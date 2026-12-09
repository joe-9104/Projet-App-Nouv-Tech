"use client";

import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { gamificationApi } from "@/features/gamification/gamification.api";
import { NotIntegratedError } from "@/lib/api/errors";
import { clamp } from "@/lib/utils";
import { zeroHistoryGamificationSnapshot } from "@/mocks/gamification";
import type {
  CompanionActionType,
  CompanionMood,
  CompanionState,
  GamificationSnapshot,
} from "@/types/gamification";

export interface CompanionReaction {
  id: number;
  action: CompanionActionType;
  label: string;
  deltaSummary: string;
  occurredAt: string;
}

interface CompanionLocalOverride {
  mood: CompanionMood;
  energy: number;
  happiness: number;
  focus: number;
  message: string;
  lastInteractionAt: string;
}

const ACTION_EFFECTS: Record<
  CompanionActionType,
  {
    label: string;
    mood: CompanionMood;
    energyDelta: number;
    happinessDelta: number;
    focusDelta: number;
    deltaSummary: string;
    message: string;
  }
> = {
  study: {
    label: "Study together",
    mood: "focused",
    energyDelta: -6,
    happinessDelta: 4,
    focusDelta: 8,
    deltaSummary: "Focus +8 · Happiness +4 · Energy −6",
    message: "Ready at the margins. Open any indexed document to start your verified study block.",
  },
  train: {
    label: "Train focus",
    mood: "energized",
    energyDelta: -8,
    happinessDelta: 5,
    focusDelta: 10,
    deltaSummary: "Focus +10 · Happiness +5 · Energy −8",
    message: "Focus calibrated. Complete real evaluations to earn verified XP once gamification persistence is enabled.",
  },
  rest: {
    label: "Rest",
    mood: "resting",
    energyDelta: 14,
    happinessDelta: 4,
    focusDelta: -2,
    deltaSummary: "Energy +14 · Happiness +4 · Focus −2",
    message: "Quiet perch, clear mind. Rest is part of every lasting academic routine.",
  },
  celebrate: {
    label: "Celebrate progress",
    mood: "celebrating",
    energyDelta: 2,
    happinessDelta: 12,
    focusDelta: 2,
    deltaSummary: "Happiness +12 · Energy +2 · Focus +2",
    message: "Setting up your study workspace is a strong first step. Looking forward to your first verified milestone.",
  },
};

/**
 * Production-honest gamification hook: never fabricates XP, streaks, or unlocked badges.
 * Always reflects the zero-state baseline until a real /api/gamification/summary/ endpoint exists.
 */
export function useGamification() {
  const [override, setOverride] = useState<CompanionLocalOverride | null>(null);
  const [lastReaction, setLastReaction] = useState<CompanionReaction | null>(null);

  const baseSnapshot: GamificationSnapshot = zeroHistoryGamificationSnapshot;

  const snapshot = useMemo<GamificationSnapshot>(() => {
    if (!override) return baseSnapshot;
    const nextCompanion: CompanionState = {
      ...baseSnapshot.companion,
      mood: override.mood,
      energy: override.energy,
      happiness: override.happiness,
      focus: override.focus,
      message: override.message,
      lastInteractionAt: override.lastInteractionAt,
    };
    return {
      ...baseSnapshot,
      companion: nextCompanion,
    };
  }, [override, baseSnapshot]);

  const performAction = useCallback(
    async (action: CompanionActionType) => {
      const effect = ACTION_EFFECTS[action];
      const nowIso = new Date().toISOString();

      try {
        await gamificationApi.performCompanionAction(action);
      } catch (err) {
        if (!(err instanceof NotIntegratedError)) {
          toast.error("Could not reach companion service.");
          return;
        }

        setOverride((prev) => {
          const current = prev ?? baseSnapshot.companion;
          return {
            mood: effect.mood,
            energy: clamp(current.energy + effect.energyDelta, 10, 100),
            happiness: clamp(current.happiness + effect.happinessDelta, 10, 100),
            focus: clamp(current.focus + effect.focusDelta, 10, 100),
            message: effect.message,
            lastInteractionAt: nowIso,
          };
        });

        setLastReaction({
          id: Date.now(),
          action,
          label: effect.label,
          deltaSummary: effect.deltaSummary,
          occurredAt: nowIso,
        });

        toast.info(`${effect.label} — local reaction only`, {
          description: `No XP awarded; ${err.requiredEndpoint} is not yet implemented on the backend.`,
        });
      }
    },
    [baseSnapshot.companion],
  );

  return {
    snapshot,
    isZeroHistory: true,
    isPreview: false as const,
    performAction,
    lastReaction,
  };
}
