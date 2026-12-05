"use client";

import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useLearnerDataMode, type LearnerDataMode } from "@/features/analytics/use-data-mode";
import { gamificationApi } from "@/features/gamification/gamification.api";
import { NotIntegratedError } from "@/lib/api/errors";
import { clamp } from "@/lib/utils";
import {
  previewGamificationSnapshot,
  zeroHistoryGamificationSnapshot,
} from "@/mocks/gamification";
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
    messages: { preview: string; zeroHistory: string };
  }
> = {
  study: {
    label: "Study together",
    mood: "focused",
    energyDelta: -6,
    happinessDelta: 4,
    focusDelta: 8,
    deltaSummary: "Focus +8 · Happiness +4 · Energy −6",
    messages: {
      preview:
        "Desk lamps on. Reviewing active recall notes side by side keeps your precision steady.",
      zeroHistory:
        "Ready at the margins. Open any indexed document to start your first verified study block.",
    },
  },
  train: {
    label: "Train focus",
    mood: "energized",
    energyDelta: -8,
    happinessDelta: 5,
    focusDelta: 10,
    deltaSummary: "Focus +10 · Happiness +5 · Energy −8",
    messages: {
      preview:
        "Sharp attention locked in. Short, deliberate retrieval drills strengthen long-term retention.",
      zeroHistory:
        "Focus calibrated. When you take your first quiz, verified XP will begin guiding my evolution.",
    },
  },
  rest: {
    label: "Rest",
    mood: "resting",
    energyDelta: 14,
    happinessDelta: 4,
    focusDelta: -2,
    deltaSummary: "Energy +14 · Happiness +4 · Focus −2",
    messages: {
      preview:
        "Stepping back lets newly encoded concepts consolidate. Sustainable cadence always outperforms cramming.",
      zeroHistory:
        "Quiet perch, clear mind. Rest is part of every lasting academic routine.",
    },
  },
  celebrate: {
    label: "Celebrate progress",
    mood: "celebrating",
    energyDelta: 2,
    happinessDelta: 12,
    focusDelta: 2,
    deltaSummary: "Happiness +12 · Energy +2 · Focus +2",
    messages: {
      preview:
        "Every completed session and honest review compounds. Well earned—let's carry this calm momentum forward.",
      zeroHistory:
        "Setting up your study workspace is a strong first step. Looking forward to earning your first milestone together.",
    },
  },
};

export function useGamification() {
  const { mode, isZeroHistory } = useLearnerDataMode();
  const [overrides, setOverrides] = useState<Partial<Record<LearnerDataMode, CompanionLocalOverride>>>({});
  const [lastReactions, setLastReactions] = useState<Partial<Record<LearnerDataMode, CompanionReaction>>>({});

  const baseSnapshot: GamificationSnapshot = isZeroHistory
    ? zeroHistoryGamificationSnapshot
    : previewGamificationSnapshot;

  const activeOverride = overrides[mode] ?? null;
  const lastReaction = lastReactions[mode] ?? null;

  const snapshot = useMemo<GamificationSnapshot>(() => {
    if (!activeOverride) return baseSnapshot;
    const nextCompanion: CompanionState = {
      ...baseSnapshot.companion,
      mood: activeOverride.mood,
      energy: activeOverride.energy,
      happiness: activeOverride.happiness,
      focus: activeOverride.focus,
      message: activeOverride.message,
      lastInteractionAt: activeOverride.lastInteractionAt,
    };
    return {
      ...baseSnapshot,
      companion: nextCompanion,
    };
  }, [activeOverride, baseSnapshot]);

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

        // Honest local preview reaction: updates companion vitals/mood only, never fabricates XP or streak gains.
        setOverrides((prev) => {
          const current = prev[mode] ?? baseSnapshot.companion;
          return {
            ...prev,
            [mode]: {
              mood: effect.mood,
              energy: clamp(current.energy + effect.energyDelta, 10, 100),
              happiness: clamp(current.happiness + effect.happinessDelta, 10, 100),
              focus: clamp(current.focus + effect.focusDelta, 10, 100),
              message: isZeroHistory ? effect.messages.zeroHistory : effect.messages.preview,
              lastInteractionAt: nowIso,
            },
          };
        });

        setLastReactions((prev) => ({
          ...prev,
          [mode]: {
            id: Date.now(),
            action,
            label: effect.label,
            deltaSummary: effect.deltaSummary,
            occurredAt: nowIso,
          },
        }));

        toast.info(`${effect.label} — preview reaction only`, {
          description: `Updated Minerva's local vitality (${effect.deltaSummary}). No XP awarded; ${err.requiredEndpoint} is pending.`,
        });
      }
    },
    [baseSnapshot.companion, isZeroHistory, mode],
  );

  return {
    snapshot,
    isZeroHistory,
    isPreview: true as const,
    performAction,
    lastReaction,
  };
}
