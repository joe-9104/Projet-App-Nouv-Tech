"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/features/auth/auth-provider";
import { NotIntegratedError } from "@/lib/api/errors";
import { focusApi } from "@/lib/focus/focus-service";
import {
  loadActiveFocusSnapshot,
  loadDistractionFreePref,
  loadLocalFocusHistory,
  saveActiveFocusSnapshot,
  saveDistractionFreePref,
  saveLocalFocusHistory,
} from "@/lib/focus/focus-storage";
import {
  clampMinutes,
  computeElapsedMinutes,
  computeFocusInsights,
  computeProgressRatio,
  computeRemainingMs,
  createSessionId,
} from "@/lib/focus/focus-timer";
import {
  DEFAULT_FOCUS_CONFIG,
  DEFAULT_FOCUS_OBJECTIVE,
  type FocusInsightsData,
  type FocusModeKind,
  type FocusObjective,
  type FocusPhase,
  type FocusSessionConfig,
  type FocusSessionRecord,
  type FocusTimerSnapshot,
} from "@/lib/focus/focus-types";

export interface FocusModeContextValue {
  snapshot: FocusTimerSnapshot;
  remainingMs: number;
  progressRatio: number;
  sessions: FocusSessionRecord[];
  insights: FocusInsightsData;
  backendAvailable: boolean | null;
  distractionFree: boolean;
  tabReturnNotice: boolean;
  dismissTabReturnNotice: () => void;
  setDistractionFree: (enabled: boolean) => void;

  // Configuration (before starting)
  setMode: (mode: FocusModeKind) => void;
  setFocusMinutes: (minutes: number) => void;
  setBreakMinutes: (minutes: number) => void;
  updateObjective: (patch: Partial<FocusObjective>) => void;

  // Session lifecycle
  startSession: () => void;
  pauseSession: () => void;
  resumeSession: () => void;
  togglePause: () => void;
  stopSession: () => void;
  completeEarly: () => void;
  startBreak: () => void;
  skipBreak: () => void;
  continueNextSession: () => void;
  returnToSetup: () => void;
}

const FocusModeContext = createContext<FocusModeContextValue | null>(null);

function buildInitialSnapshot(): FocusTimerSnapshot {
  return {
    clientSessionId: createSessionId(),
    phase: "setup",
    config: { ...DEFAULT_FOCUS_CONFIG },
    objective: { ...DEFAULT_FOCUS_OBJECTIVE },
    cycleCount: 0,
    startedAtMs: null,
    targetEndMs: null,
    pausedRemainingMs: null,
    totalDurationMs: DEFAULT_FOCUS_CONFIG.focusMinutes * 60_000,
    sessionStartedAtIso: null,
    lastAwardedXp: null,
    lastBackendSynced: false,
  };
}

export function FocusModeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id != null ? String(user.id) : null;

  const [snapshot, setSnapshot] = useState<FocusTimerSnapshot>(buildInitialSnapshot);
  const [remainingMs, setRemainingMs] = useState<number>(
    DEFAULT_FOCUS_CONFIG.focusMinutes * 60_000,
  );
  const [sessions, setSessions] = useState<FocusSessionRecord[]>([]);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [distractionFree, setDistractionFreeState] = useState(false);
  const [tabReturnNotice, setTabReturnNotice] = useState(false);

  const hydratedRef = useRef(false);
  const completedIdsRef = useRef<Set<string>>(new Set());
  const snapshotRef = useRef(snapshot);
  const leftWhileFocusingRef = useRef(false);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  // Hydrate persisted active session, local history, and zen preference per user
  useEffect(() => {
    const savedActive = loadActiveFocusSnapshot(userId);
    const savedHistory = loadLocalFocusHistory(userId);
    const savedZen = loadDistractionFreePref(userId);

    for (const r of savedHistory) {
      completedIdsRef.current.add(r.clientSessionId);
    }

    queueMicrotask(() => {
      if (savedActive) {
        setSnapshot(savedActive);
        setRemainingMs(computeRemainingMs(savedActive, Date.now()));
      }
      setSessions(savedHistory);
      setDistractionFreeState(savedZen);
      hydratedRef.current = true;
    });

    // Check if backend focus session history endpoint is live
    let active = true;
    focusApi
      .listSessions()
      .then((remote) => {
        if (!active) return;
        setBackendAvailable(true);
        if (remote.length > 0) {
          setSessions(remote);
          saveLocalFocusHistory(userId, remote);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof NotIntegratedError) {
          setBackendAvailable(false);
        }
      });

    return () => {
      active = false;
    };
  }, [userId]);

  // Persist active timer snapshot across refreshes
  useEffect(() => {
    if (!hydratedRef.current) return;
    saveActiveFocusSnapshot(userId, snapshot);
  }, [userId, snapshot]);

  const setDistractionFree = useCallback(
    (enabled: boolean) => {
      setDistractionFreeState(enabled);
      saveDistractionFreePref(userId, enabled);
    },
    [userId],
  );

  const dismissTabReturnNotice = useCallback(() => {
    setTabReturnNotice(false);
  }, []);

  // Gentle, non-nagging tab-visibility reminder if the student leaves during an active focus session
  useEffect(() => {
    const onVisibilityChange = () => {
      const cur = snapshotRef.current;
      if (document.hidden) {
        if (cur.phase === "focusing") {
          leftWhileFocusingRef.current = true;
        }
      } else {
        // Immediately resync timestamp-based remaining ms on tab return
        setRemainingMs(computeRemainingMs(cur, Date.now()));
        if (leftWhileFocusingRef.current && cur.phase === "focusing") {
          leftWhileFocusingRef.current = false;
          setTabReturnNotice(true);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  // Idempotent session completion handler (prevents duplicate records / duplicate XP)
  const finalizeFocusCompletion = useCallback(
    async (completedSnap: FocusTimerSnapshot, actualMinutes: number) => {
      const cid = completedSnap.clientSessionId;
      if (completedIdsRef.current.has(cid)) return;
      completedIdsRef.current.add(cid);

      const nowIso = new Date().toISOString();
      const startedAtIso = completedSnap.sessionStartedAtIso ?? nowIso;

      const localRecord: FocusSessionRecord = {
        id: `local-${cid}`,
        clientSessionId: cid,
        mode: completedSnap.config.mode,
        subject: completedSnap.objective.subject.trim() || "Focused Study",
        chapter: completedSnap.objective.chapter.trim(),
        objective:
          completedSnap.objective.objectiveText.trim() || "Focused study session",
        category: completedSnap.objective.category,
        documentId: completedSnap.objective.documentId,
        plannedMinutes: completedSnap.config.focusMinutes,
        actualMinutes: Math.max(1, actualMinutes),
        status: "completed",
        startedAt: startedAtIso,
        completedAt: nowIso,
        xpAwarded: null,
        backendSynced: false,
      };

      setSessions((prev) => {
        const next = [localRecord, ...prev.filter((r) => r.clientSessionId !== cid)];
        saveLocalFocusHistory(userId, next);
        return next;
      });

      setSnapshot((prev) => ({
        ...prev,
        phase: "completed",
        cycleCount: prev.cycleCount + 1,
        startedAtMs: null,
        targetEndMs: null,
        pausedRemainingMs: 0,
        lastAwardedXp: null,
        lastBackendSynced: false,
      }));
      setRemainingMs(0);

      // Attempt real backend persistence & XP confirmation (never fakes XP if 404/501)
      try {
        const res = await focusApi.completeSession({
          client_session_id: cid,
          mode: completedSnap.config.mode,
          category: completedSnap.objective.category,
          subject: localRecord.subject,
          chapter: localRecord.chapter,
          objective: localRecord.objective,
          document_id: localRecord.documentId,
          planned_minutes: localRecord.plannedMinutes,
          actual_minutes: localRecord.actualMinutes,
          started_at: startedAtIso,
          completed_at: nowIso,
        });
        setBackendAvailable(true);
        const syncedRecord: FocusSessionRecord = {
          ...localRecord,
          id: res.session?.id ?? localRecord.id,
          xpAwarded: res.xp_awarded,
          backendSynced: true,
        };
        setSessions((prev) => {
          const next = [syncedRecord, ...prev.filter((r) => r.clientSessionId !== cid)];
          saveLocalFocusHistory(userId, next);
          return next;
        });
        setSnapshot((prev) =>
          prev.clientSessionId === cid
            ? {
                ...prev,
                lastAwardedXp: res.xp_awarded,
                lastBackendSynced: true,
              }
            : prev,
        );
      } catch (err) {
        if (err instanceof NotIntegratedError) {
          setBackendAvailable(false);
        }
      }
    },
    [userId],
  );

  // Single timestamp-based interval (250ms cadence for crisp ring & zero drift)
  useEffect(() => {
    if (snapshot.phase !== "focusing" && snapshot.phase !== "break") {
      return;
    }

    const tick = () => {
      const cur = snapshotRef.current;
      const rem = computeRemainingMs(cur, Date.now());
      setRemainingMs(rem);

      if (rem <= 0) {
        if (cur.phase === "focusing") {
          void finalizeFocusCompletion(cur, cur.config.focusMinutes);
        } else if (cur.phase === "break") {
          setSnapshot((prev) => ({
            ...prev,
            phase: "setup",
            clientSessionId: createSessionId(),
            startedAtMs: null,
            targetEndMs: null,
            pausedRemainingMs: null,
            totalDurationMs: prev.config.focusMinutes * 60_000,
          }));
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [snapshot.phase, snapshot.targetEndMs, finalizeFocusCompletion]);

  const setMode = useCallback((mode: FocusModeKind) => {
    setSnapshot((prev) => {
      const nextConfig: FocusSessionConfig =
        mode === "pomodoro"
          ? {
              mode: "pomodoro",
              focusMinutes: 25,
              breakMinutes: 5,
              longBreakMinutes: 15,
              cyclesBeforeLongBreak: 4,
            }
          : mode === "deep_work"
            ? {
                mode: "deep_work",
                focusMinutes: 45,
                breakMinutes: 10,
                longBreakMinutes: 20,
                cyclesBeforeLongBreak: 2,
              }
            : {
                ...prev.config,
                mode: "custom",
              };
      const durationMs = nextConfig.focusMinutes * 60_000;
      setRemainingMs(durationMs);
      return {
        ...prev,
        config: nextConfig,
        totalDurationMs: durationMs,
      };
    });
  }, []);

  const setFocusMinutes = useCallback((minutes: number) => {
    const clamped = clampMinutes(minutes, 5, 180);
    setSnapshot((prev) => {
      const durationMs = clamped * 60_000;
      if (prev.phase === "setup") {
        setRemainingMs(durationMs);
      }
      return {
        ...prev,
        config: { ...prev.config, focusMinutes: clamped },
        totalDurationMs: prev.phase === "setup" ? durationMs : prev.totalDurationMs,
      };
    });
  }, []);

  const setBreakMinutes = useCallback((minutes: number) => {
    const clamped = clampMinutes(minutes, 3, 30);
    setSnapshot((prev) => ({
      ...prev,
      config: { ...prev.config, breakMinutes: clamped },
    }));
  }, []);

  const updateObjective = useCallback((patch: Partial<FocusObjective>) => {
    setSnapshot((prev) => ({
      ...prev,
      objective: { ...prev.objective, ...patch },
    }));
  }, []);

  const startSession = useCallback(() => {
    const now = Date.now();
    const cur = snapshotRef.current;
    const durationMs = cur.config.focusMinutes * 60_000;
    const newId = createSessionId();
    setTabReturnNotice(false);
    leftWhileFocusingRef.current = false;

    const nextSnap: FocusTimerSnapshot = {
      ...cur,
      clientSessionId: newId,
      phase: "focusing",
      startedAtMs: now,
      targetEndMs: now + durationMs,
      pausedRemainingMs: null,
      totalDurationMs: durationMs,
      sessionStartedAtIso: new Date(now).toISOString(),
      lastAwardedXp: null,
      lastBackendSynced: false,
    };
    setSnapshot(nextSnap);
    setRemainingMs(durationMs);
  }, []);

  const pauseSession = useCallback(() => {
    const now = Date.now();
    setSnapshot((prev) => {
      if (prev.phase !== "focusing") return prev;
      const rem = computeRemainingMs(prev, now);
      setRemainingMs(rem);
      return {
        ...prev,
        phase: "paused",
        startedAtMs: null,
        targetEndMs: null,
        pausedRemainingMs: rem,
      };
    });
  }, []);

  const resumeSession = useCallback(() => {
    const now = Date.now();
    setSnapshot((prev) => {
      if (prev.phase !== "paused") return prev;
      const rem = Math.max(1000, prev.pausedRemainingMs ?? prev.totalDurationMs);
      setRemainingMs(rem);
      return {
        ...prev,
        phase: "focusing",
        startedAtMs: now,
        targetEndMs: now + rem,
        pausedRemainingMs: null,
      };
    });
  }, []);

  const togglePause = useCallback(() => {
    if (snapshotRef.current.phase === "focusing") {
      pauseSession();
    } else if (snapshotRef.current.phase === "paused") {
      resumeSession();
    }
  }, [pauseSession, resumeSession]);

  const stopSession = useCallback(() => {
    setTabReturnNotice(false);
    leftWhileFocusingRef.current = false;
    setSnapshot((prev) => {
      const durationMs = prev.config.focusMinutes * 60_000;
      setRemainingMs(durationMs);
      return {
        ...prev,
        clientSessionId: createSessionId(),
        phase: "setup" as FocusPhase,
        startedAtMs: null,
        targetEndMs: null,
        pausedRemainingMs: null,
        totalDurationMs: durationMs,
        sessionStartedAtIso: null,
        lastAwardedXp: null,
        lastBackendSynced: false,
      };
    });
  }, []);

  const completeEarly = useCallback(() => {
    const cur = snapshotRef.current;
    if (cur.phase !== "focusing" && cur.phase !== "paused") return;
    const rem = computeRemainingMs(cur, Date.now());
    const elapsedMins = computeElapsedMinutes(cur.totalDurationMs, rem);
    void finalizeFocusCompletion(cur, elapsedMins);
  }, [finalizeFocusCompletion]);

  const startBreak = useCallback(() => {
    const now = Date.now();
    const cur = snapshotRef.current;
    const isLongBreak =
      cur.config.mode === "pomodoro" &&
      cur.cycleCount > 0 &&
      cur.cycleCount % cur.config.cyclesBeforeLongBreak === 0;
    const breakMins = isLongBreak
      ? cur.config.longBreakMinutes
      : cur.config.breakMinutes;
    const durationMs = breakMins * 60_000;
    setTabReturnNotice(false);

    setSnapshot({
      ...cur,
      phase: "break",
      startedAtMs: now,
      targetEndMs: now + durationMs,
      pausedRemainingMs: null,
      totalDurationMs: durationMs,
    });
    setRemainingMs(durationMs);
  }, []);

  const skipBreak = useCallback(() => {
    stopSession();
  }, [stopSession]);

  const continueNextSession = useCallback(() => {
    startSession();
  }, [startSession]);

  const returnToSetup = useCallback(() => {
    stopSession();
  }, [stopSession]);

  const progressRatio = useMemo(
    () => computeProgressRatio(snapshot.totalDurationMs, remainingMs),
    [snapshot.totalDurationMs, remainingMs],
  );

  const insights = useMemo(() => computeFocusInsights(sessions), [sessions]);

  const value = useMemo<FocusModeContextValue>(
    () => ({
      snapshot,
      remainingMs,
      progressRatio,
      sessions,
      insights,
      backendAvailable,
      distractionFree,
      tabReturnNotice,
      dismissTabReturnNotice,
      setDistractionFree,
      setMode,
      setFocusMinutes,
      setBreakMinutes,
      updateObjective,
      startSession,
      pauseSession,
      resumeSession,
      togglePause,
      stopSession,
      completeEarly,
      startBreak,
      skipBreak,
      continueNextSession,
      returnToSetup,
    }),
    [
      snapshot,
      remainingMs,
      progressRatio,
      sessions,
      insights,
      backendAvailable,
      distractionFree,
      tabReturnNotice,
      dismissTabReturnNotice,
      setDistractionFree,
      setMode,
      setFocusMinutes,
      setBreakMinutes,
      updateObjective,
      startSession,
      pauseSession,
      resumeSession,
      togglePause,
      stopSession,
      completeEarly,
      startBreak,
      skipBreak,
      continueNextSession,
      returnToSetup,
    ],
  );

  return (
    <FocusModeContext.Provider value={value}>
      {children}
    </FocusModeContext.Provider>
  );
}

export function useFocusMode(): FocusModeContextValue {
  const ctx = useContext(FocusModeContext);
  if (!ctx) {
    throw new Error("useFocusMode must be used within a FocusModeProvider");
  }
  return ctx;
}
