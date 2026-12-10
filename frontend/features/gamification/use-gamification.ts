"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { gamificationApi } from "@/features/gamification/gamification.api";
import { ApiError, NotIntegratedError } from "@/lib/api/errors";
import { buildZeroHistoryGamificationSnapshot } from "@/mocks/gamification";
import type {
  CompanionActionType,
  CompanionMood,
  GamificationLoadState,
  GamificationSnapshot,
} from "@/types/gamification";

export interface CompanionReaction {
  id: number;
  action: CompanionActionType;
  label: string;
  note: string;
  occurredAt: string;
}

export interface XpGainCelebration {
  id: number;
  amount: number;
  reason: string;
  leveledUp: boolean;
  newLevel: number;
  newTitle: string;
}

const ENCOURAGEMENT_MESSAGES = [
  "Short, focused study sessions compound faster than last-minute cramming. Pick one concept and master it cleanly.",
  "Every missed question in a quiz narrows down exactly what to review next. Clarity comes from testing, not just rereading.",
  "Consistency beats intensity. Even twenty uninterrupted minutes with your course PDFs moves your understanding forward.",
  "Active recall builds lasting memory. Open your AI workspace, ask one sharp question, and trace it back to the source page.",
];

function isSnapshotEmpty(s: GamificationSnapshot): boolean {
  const hasXp = s.xp.totalXp > 0 || s.xp.transactions.length > 0;
  const hasStreak = s.streak.currentStreak > 0 || s.streak.todayMinutes > 0;
  const hasUnlockedBadge = s.badges.some((b) => b.unlocked);
  const hasActivities = (s.completedActivitiesCount ?? 0) > 0;
  return !hasXp && !hasStreak && !hasUnlockedBadge && !hasActivities;
}

/**
 * Production-honest gamification hook:
 * - Queries GET /api/gamification/summary/ for the authenticated user.
 * - Cleanly separates loading, live, zero_activity, backend_unavailable, unauthenticated, and network_error.
 * - Never fabricates XP, streaks, achievements, or fake vitality updates.
 */
export function useGamification() {
  const router = useRouter();
  const [loadState, setLoadState] = useState<GamificationLoadState>("loading");
  const [serverSnapshot, setServerSnapshot] = useState<GamificationSnapshot | null>(null);
  const [visualMoodOverride, setVisualMoodOverride] = useState<CompanionMood | null>(null);
  const [visualMessageOverride, setVisualMessageOverride] = useState<string | null>(null);
  const [lastReaction, setLastReaction] = useState<CompanionReaction | null>(null);
  const [xpCelebration, setXpCelebration] = useState<XpGainCelebration | null>(null);

  const encourageIdxRef = useRef(0);
  const prevXpRef = useRef<number | null>(null);
  const prevLevelRef = useRef<number | null>(null);

  const zeroBaseline = useMemo(() => buildZeroHistoryGamificationSnapshot(), []);

  const applySummaryResult = useCallback((data: GamificationSnapshot) => {
    setServerSnapshot(data);
    setVisualMoodOverride(null);
    setVisualMessageOverride(null);

    if (prevXpRef.current !== null && data.xp.totalXp > prevXpRef.current) {
      const delta = data.xp.totalXp - prevXpRef.current;
      const latestTx = data.xp.transactions[0];
      const leveledUp = prevLevelRef.current !== null && data.xp.level > prevLevelRef.current;
      setXpCelebration({
        id: Date.now(),
        amount: delta,
        reason: latestTx?.label ?? "Completed learning activity",
        leveledUp,
        newLevel: data.xp.level,
        newTitle: data.xp.levelTitle,
      });
    }
    prevXpRef.current = data.xp.totalXp;
    prevLevelRef.current = data.xp.level;

    setLoadState(isSnapshotEmpty(data) ? "zero_activity" : "live");
  }, []);

  const applySummaryError = useCallback((err: unknown) => {
    setServerSnapshot(null);
    if (err instanceof NotIntegratedError) {
      setLoadState("backend_unavailable");
    } else if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      setLoadState("unauthenticated");
    } else {
      setLoadState("network_error");
    }
  }, []);

  const fetchSummary = useCallback(async () => {
    setLoadState("loading");
    try {
      const data = await gamificationApi.getSummary();
      applySummaryResult(data);
    } catch (err) {
      applySummaryError(err);
    }
  }, [applySummaryError, applySummaryResult]);

  useEffect(() => {
    let active = true;
    gamificationApi
      .getSummary()
      .then((data) => {
        if (active) applySummaryResult(data);
      })
      .catch((err) => {
        if (active) applySummaryError(err);
      });
    return () => {
      active = false;
    };
  }, [applySummaryError, applySummaryResult]);

  const baseSnapshot = serverSnapshot ?? zeroBaseline;

  const snapshot = useMemo<GamificationSnapshot>(() => {
    if (!visualMoodOverride && !visualMessageOverride) return baseSnapshot;
    return {
      ...baseSnapshot,
      companion: {
        ...baseSnapshot.companion,
        mood: visualMoodOverride ?? baseSnapshot.companion.mood,
        message: visualMessageOverride ?? baseSnapshot.companion.message,
      },
    };
  }, [baseSnapshot, visualMoodOverride, visualMessageOverride]);

  const isZeroHistory = loadState === "zero_activity" || loadState === "backend_unavailable";
  const hasRealProgress = loadState === "live";

  const performAction = useCallback(
    async (action: CompanionActionType) => {
      const nowIso = new Date().toISOString();

      // "Train" connects directly to a real learning activity
      if (action === "train") {
        setLastReaction({
          id: Date.now(),
          action: "train",
          label: "Train",
          note: "Opening Quiz Center for a real concept evaluation",
          occurredAt: nowIso,
        });
        router.push("/quizzes");
        return;
      }

      // If backend persistence is live, send action to server first
      if (loadState === "live" || loadState === "zero_activity") {
        try {
          const res = await gamificationApi.performCompanionAction(action);
          setServerSnapshot((prev) =>
            prev ? { ...prev, companion: res.companion } : prev,
          );
          setVisualMoodOverride(null);
          setVisualMessageOverride(null);
          setLastReaction({
            id: Date.now(),
            action,
            label:
              action === "encourage"
                ? "Encourage"
                : action === "rest"
                  ? "Rest"
                  : "Celebrate",
            note: res.message ?? "Companion updated",
            occurredAt: nowIso,
          });
          return;
        } catch (err) {
          if (!(err instanceof NotIntegratedError)) {
            toast.error("Could not update companion right now.");
            return;
          }
          // Fall through to honest visual-only reactions if action endpoint is not yet deployed
        }
      }

      if (action === "encourage") {
        const msg =
          ENCOURAGEMENT_MESSAGES[encourageIdxRef.current % ENCOURAGEMENT_MESSAGES.length];
        encourageIdxRef.current += 1;
        setVisualMoodOverride("focused");
        setVisualMessageOverride(msg);
        setLastReaction({
          id: Date.now(),
          action: "encourage",
          label: "Encourage",
          note: "Study reminder",
          occurredAt: nowIso,
        });
        return;
      }

      if (action === "rest") {
        const isAlreadyResting = snapshot.companion.mood === "resting";
        setVisualMoodOverride(isAlreadyResting ? "curious" : "resting");
        setVisualMessageOverride(
          isAlreadyResting
            ? "Back at the study desk. Whenever you are ready, open a PDF or start a quick concept quiz."
            : "Taking a quiet break. Rest consolidates memory between focused study sessions.",
        );
        setLastReaction({
          id: Date.now(),
          action: "rest",
          label: isAlreadyResting ? "Wake up" : "Rest",
          note: isAlreadyResting ? "Ready to study" : "Resting pose active",
          occurredAt: nowIso,
        });
        return;
      }

      if (action === "celebrate") {
        const unlockedBadges = snapshot.badges.filter((b) => b.unlocked);
        if (!hasRealProgress && unlockedBadges.length === 0) {
          setVisualMoodOverride("curious");
          setVisualMessageOverride(
            "Complete your first quiz or study session to unlock a real milestone worth celebrating together.",
          );
          setLastReaction({
            id: Date.now(),
            action: "celebrate",
            label: "Celebrate",
            note: "Unlocks with your first real milestone",
            occurredAt: nowIso,
          });
          return;
        }

        const latestBadge = unlockedBadges[0];
        setVisualMoodOverride("celebrating");
        setVisualMessageOverride(
          latestBadge
            ? `Celebrating "${latestBadge.title}" and ${snapshot.xp.totalXp.toLocaleString()} verified XP. Keep building your momentum.`
            : `Celebrating ${snapshot.xp.totalXp.toLocaleString()} verified XP across your completed learning activities.`,
        );
        setLastReaction({
          id: Date.now(),
          action: "celebrate",
          label: "Celebrate",
          note: latestBadge ? `Milestone: ${latestBadge.title}` : "Progress celebrated",
          occurredAt: nowIso,
        });
      }
    },
    [hasRealProgress, loadState, router, snapshot.badges, snapshot.companion.mood, snapshot.xp.totalXp],
  );

  const dismissXpCelebration = useCallback(() => {
    setXpCelebration(null);
  }, []);

  return {
    snapshot,
    loadState,
    isZeroHistory,
    hasRealProgress,
    isPreview: false as const,
    performAction,
    lastReaction,
    xpCelebration,
    dismissXpCelebration,
    refresh: fetchSummary,
  };
}
