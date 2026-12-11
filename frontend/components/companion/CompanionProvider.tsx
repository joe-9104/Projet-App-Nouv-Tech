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
import { usePathname } from "next/navigation";
import {
  AthenaCelebrationOverlay,
  type PerfectScoreCelebrationData,
} from "@/components/companion/AthenaCelebrationOverlay";
import { FloatingCompanion } from "@/components/companion/FloatingCompanion";
import { useAuth } from "@/features/auth/auth-provider";
import {
  DEFAULT_COMPANION_PREFS,
  EMOTION_DEFAULT_MESSAGE,
  type CompanionEmotion,
  type CompanionPreferences,
} from "@/lib/companion/companion-config";
import {
  emitCompanionEvent,
  subscribeCompanionEvents,
  type CompanionEventPayload,
} from "@/lib/companion/companion-events";
import {
  loadCompanionPreferences,
  mapEventToReaction,
  saveCompanionPreferences,
} from "@/lib/companion/companion-state";

interface CompanionContextValue {
  emotion: CompanionEmotion;
  message: string;
  bubbleVisible: boolean;
  panelOpen: boolean;
  hasIndicator: boolean;
  reactionNonce: number;
  level: number;
  prefs: CompanionPreferences;
  openPanel: () => void;
  closePanel: () => void;
  dismissBubble: () => void;
  minimizeWidget: () => void;
  reopenWidget: () => void;
  updatePrefs: (patch: Partial<CompanionPreferences>) => void;
  toggleRest: () => void;
  triggerEvent: (event: CompanionEventPayload) => void;
  setLevel: (level: number) => void;
}

const CompanionContext = createContext<CompanionContextValue | null>(null);

const INACTIVITY_SLEEP_MS = 3 * 60 * 1000; // Gently doze off after 3 min idle

export function CompanionProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  const pathname = usePathname();
  const userId = user?.id ? String(user.id) : null;

  const [emotion, setEmotion] = useState<CompanionEmotion>("idle");
  const [message, setMessage] = useState<string>(EMOTION_DEFAULT_MESSAGE.idle);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [hasIndicator, setHasIndicator] = useState(false);
  const [reactionNonce, setReactionNonce] = useState(0);
  const [level, setLevel] = useState(1);
  const [prefs, setPrefs] = useState<CompanionPreferences>(DEFAULT_COMPANION_PREFS);
  const [celebrationData, setCelebrationData] = useState<PerfectScoreCelebrationData | null>(null);

  const revertTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const lastWorkspacePathRef = useRef<string | null>(null);

  // Load persisted per-user preferences
  useEffect(() => {
    if (status !== "authenticated" || !userId) return;
    const saved = loadCompanionPreferences(userId);
    queueMicrotask(() => setPrefs(saved));
  }, [status, userId]);

  const clearTimers = useCallback(() => {
    if (revertTimerRef.current) {
      window.clearTimeout(revertTimerRef.current);
      revertTimerRef.current = null;
    }
    if (bubbleTimerRef.current) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
  }, []);

  const handleEvent = useCallback(
    (event: CompanionEventPayload) => {
      clearTimers();
      const reaction = mapEventToReaction(event);
      setEmotion(reaction.emotion);
      setMessage(reaction.message);
      setReactionNonce((n) => n + 1);
      if (event.level) setLevel(event.level);
      if (reaction.showIndicator) setHasIndicator(true);

      // Launch creative full congratulation overlay on 100% perfect quiz score
      if (
        event.type === "quiz.perfect_score" ||
        (event.type === "quiz.completed" && (event.scorePercent ?? 0) >= 100)
      ) {
        setCelebrationData({
          scorePercent: event.scorePercent ?? 100,
          correctCount: event.correctCount,
          totalQuestions: event.totalQuestions,
          level: event.level ?? level,
        });
      }

      setBubbleVisible(true);
      bubbleTimerRef.current = window.setTimeout(() => {
        setBubbleVisible(false);
      }, reaction.revertAfterMs ?? 5500);

      if (reaction.revertAfterMs !== null) {
        revertTimerRef.current = window.setTimeout(() => {
          setEmotion("idle");
        }, reaction.revertAfterMs);
      }
    },
    [clearTimers, level],
  );

  // Subscribe to global companion event bus
  useEffect(() => {
    return subscribeCompanionEvents(handleEvent);
  }, [handleEvent]);

  // Automatic contextual reaction when student enters a document in AI Study Workspace
  useEffect(() => {
    if (status !== "authenticated") return;
    if (pathname.startsWith("/workspace/") && lastWorkspacePathRef.current !== pathname) {
      lastWorkspacePathRef.current = pathname;
      queueMicrotask(() => {
        emitCompanionEvent({ type: "workspace.opened" });
      });
    }
  }, [pathname, status]);

  // Gentle inactivity rest transition
  useEffect(() => {
    if (typeof window === "undefined" || status !== "authenticated") return;

    const resetIdle = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        setEmotion((cur) => (cur === "idle" ? "sleeping" : cur));
      }, INACTIVITY_SLEEP_MS);
    };

    resetIdle();
    window.addEventListener("pointerdown", resetIdle, { passive: true });
    window.addEventListener("keydown", resetIdle, { passive: true });
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      window.removeEventListener("pointerdown", resetIdle);
      window.removeEventListener("keydown", resetIdle);
    };
  }, [status]);

  useEffect(() => clearTimers, [clearTimers]);

  const updatePrefs = useCallback(
    (patch: Partial<CompanionPreferences>) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        saveCompanionPreferences(userId, next);
        return next;
      });
    },
    [userId],
  );

  const openPanel = useCallback(() => {
    setPanelOpen(true);
    setBubbleVisible(false);
    setHasIndicator(false);
  }, []);

  const closePanel = useCallback(() => {
    setPanelOpen(false);
  }, []);

  const dismissBubble = useCallback(() => {
    setBubbleVisible(false);
  }, []);

  const minimizeWidget = useCallback(() => {
    setPanelOpen(false);
    setBubbleVisible(false);
    updatePrefs({ minimized: true });
  }, [updatePrefs]);

  const reopenWidget = useCallback(() => {
    updatePrefs({ enabled: true, minimized: false });
  }, [updatePrefs]);

  const toggleRest = useCallback(() => {
    if (emotion === "sleeping") {
      clearTimers();
      setEmotion("idle");
      setMessage(EMOTION_DEFAULT_MESSAGE.idle);
      setReactionNonce((n) => n + 1);
    } else {
      handleEvent({ type: "companion.rest" });
    }
  }, [clearTimers, emotion, handleEvent]);

  const triggerEvent = useCallback((event: CompanionEventPayload) => {
    emitCompanionEvent(event);
  }, []);

  const value = useMemo<CompanionContextValue>(
    () => ({
      emotion,
      message,
      bubbleVisible,
      panelOpen,
      hasIndicator,
      reactionNonce,
      level,
      prefs,
      openPanel,
      closePanel,
      dismissBubble,
      minimizeWidget,
      reopenWidget,
      updatePrefs,
      toggleRest,
      triggerEvent,
      setLevel,
    }),
    [
      bubbleVisible,
      closePanel,
      dismissBubble,
      emotion,
      hasIndicator,
      level,
      message,
      minimizeWidget,
      openPanel,
      panelOpen,
      prefs,
      reactionNonce,
      reopenWidget,
      toggleRest,
      triggerEvent,
      updatePrefs,
    ],
  );

  // Only show the global floating widget for authenticated non-admin student views (or all auth views except login/landing)
  const showFloating = status === "authenticated" && !pathname.startsWith("/admin");

  return (
    <CompanionContext.Provider value={value}>
      {children}
      {showFloating && <FloatingCompanion />}
      <AthenaCelebrationOverlay
        data={celebrationData}
        onClose={() => setCelebrationData(null)}
      />
    </CompanionContext.Provider>
  );
}

export function useCompanion(): CompanionContextValue {
  const ctx = useContext(CompanionContext);
  if (!ctx) {
    throw new Error("useCompanion must be used inside CompanionProvider");
  }
  return ctx;
}
