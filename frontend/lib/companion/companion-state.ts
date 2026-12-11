import {
  DEFAULT_COMPANION_PREFS,
  type CompanionEmotion,
  type CompanionPreferences,
} from "@/lib/companion/companion-config";
import type { CompanionEventPayload } from "@/lib/companion/companion-events";

export interface CompanionReactionResult {
  emotion: CompanionEmotion;
  message: string;
  /** Milliseconds before gracefully returning to idle (null = stays until next interaction) */
  revertAfterMs: number | null;
  /** Subtle badge dot on the floating widget when a notable milestone occurred */
  showIndicator?: boolean;
}

/**
 * Pure state-machine mapper: translates verified learning events into
 * emotionally appropriate, non-judgmental Athena reactions.
 */
export function mapEventToReaction(event: CompanionEventPayload): CompanionReactionResult {
  switch (event.type) {
    case "quiz.perfect_score":
      return {
        emotion: "celebrating",
        message: event.customMessage ?? "PERFECT SCORE! You absolutely nailed it!",
        revertAfterMs: 7000,
        showIndicator: true,
      };
    case "quiz.completed": {
      const pct = event.scorePercent ?? 70;
      if (pct >= 100) {
        return {
          emotion: "celebrating",
          message: event.customMessage ?? "PERFECT SCORE! You absolutely nailed it!",
          revertAfterMs: 7000,
          showIndicator: true,
        };
      }
      if (pct >= 60) {
        return {
          emotion: "happy",
          message: event.customMessage ?? "Great work! Your knowledge is growing.",
          revertAfterMs: 6000,
        };
      }
      return {
        emotion: "sad",
        message: event.customMessage ?? "Don't worry. Every mistake is an opportunity to learn.",
        revertAfterMs: 6500,
      };
    }
    case "quiz.correct":
      return {
        emotion: "happy",
        message: event.customMessage ?? "Bravo! Correct answer — keep that momentum going!",
        revertAfterMs: 4200,
      };
    case "quiz.incorrect":
      return {
        emotion: "sad",
        message:
          event.customMessage ??
          "Don't worry! Every mistake teaches you something — check the explanation and nail the next one!",
        revertAfterMs: 5500,
      };
    case "study.session.completed":
      return {
        emotion: "happy",
        message: event.customMessage ?? "Another productive session completed!",
        revertAfterMs: 5500,
      };
    case "study.goal.completed":
      return {
        emotion: "celebrating",
        message: event.customMessage ?? "You completed today's goal. Amazing!",
        revertAfterMs: 6500,
        showIndicator: true,
      };
    case "streak.milestone":
      return {
        emotion: "celebrating",
        message:
          event.customMessage ??
          (event.streakDays
            ? `${event.streakDays}-day streak! Your consistency is paying off!`
            : "Your consistency is paying off!"),
        revertAfterMs: 7000,
        showIndicator: true,
      };
    case "achievement.unlocked":
      return {
        emotion: "celebrating",
        message:
          event.customMessage ??
          (event.badgeTitle
            ? `Achievement unlocked: ${event.badgeTitle}!`
            : "You unlocked a new achievement!"),
        revertAfterMs: 7000,
        showIndicator: true,
      };
    case "companion.level_up":
      return {
        emotion: "level_up",
        message:
          event.customMessage ??
          (event.level
            ? `Level ${event.level} reached! Your learning journey keeps evolving.`
            : "A new level! Your learning journey keeps evolving."),
        revertAfterMs: 8000,
        showIndicator: true,
      };
    case "workspace.opened":
      return {
        emotion: "thinking",
        message: event.customMessage ?? "What are we learning today?",
        revertAfterMs: 5000,
      };
    case "user.returned":
      return {
        emotion: "happy",
        message: event.customMessage ?? "Welcome back! Ready to continue where you left off?",
        revertAfterMs: 5000,
      };
    case "companion.rest":
      return {
        emotion: "sleeping",
        message: event.customMessage ?? "Taking a break is part of learning.",
        revertAfterMs: null,
      };
  }
}

function prefsKey(userId: string | null | undefined): string {
  return `athenia.companion.prefs.${userId || "anon"}.v1`;
}

export function loadCompanionPreferences(userId: string | null | undefined): CompanionPreferences {
  if (typeof window === "undefined") return { ...DEFAULT_COMPANION_PREFS };
  try {
    const raw = window.localStorage.getItem(prefsKey(userId));
    if (!raw) return { ...DEFAULT_COMPANION_PREFS };
    const parsed = JSON.parse(raw) as Partial<CompanionPreferences>;
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : true,
      animationsEnabled:
        typeof parsed.animationsEnabled === "boolean" ? parsed.animationsEnabled : true,
      messagesEnabled:
        typeof parsed.messagesEnabled === "boolean" ? parsed.messagesEnabled : true,
      size: parsed.size === "sm" || parsed.size === "md" ? parsed.size : "md",
      minimized: typeof parsed.minimized === "boolean" ? parsed.minimized : false,
    };
  } catch {
    return { ...DEFAULT_COMPANION_PREFS };
  }
}

export function saveCompanionPreferences(
  userId: string | null | undefined,
  prefs: CompanionPreferences,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(prefsKey(userId), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private mode errors
  }
}
