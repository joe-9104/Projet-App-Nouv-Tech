"use client";

import { CompanionCharacter } from "@/components/companion/CompanionCharacter";
import type { CompanionEmotion } from "@/lib/companion/companion-config";
import type { FocusPhase } from "@/lib/focus/focus-types";
import { useCompanion } from "@/components/companion/CompanionProvider";

interface FocusCompanionProps {
  phase: FocusPhase;
  distracted: boolean;
}

const PHASE_COPY: Record<
  FocusPhase | "distraction",
  { emotion: CompanionEmotion; caption: string }
> = {
  setup: {
    emotion: "idle",
    caption: "Set one clear goal and we’ll study together.",
  },
  focusing: {
    emotion: "thinking",
    caption: "Quietly studying beside you. Stay steady.",
  },
  paused: {
    emotion: "idle",
    caption: "Paused whenever you need a quick breather.",
  },
  completed: {
    emotion: "celebrating",
    caption: "Session complete! That was focused work.",
  },
  break: {
    emotion: "happy",
    caption: "Time to stretch, hydrate, and rest your eyes.",
  },
  distraction: {
    emotion: "encouraging",
    caption: "Welcome back — take a breath and return to your goal.",
  },
};

export function FocusCompanion({ phase, distracted }: FocusCompanionProps) {
  const { level } = useCompanion();
  const key = distracted && phase === "focusing" ? "distraction" : phase;
  const { emotion, caption } = PHASE_COPY[key];

  return (
    <div
      className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface/95 px-4 py-2.5 shadow-xs"
      data-testid="focus-companion"
    >
      <CompanionCharacter emotion={emotion} level={level} size="sm" />
      <div className="min-w-0 max-w-[260px]">
        <p className="text-[13px] font-semibold text-fg">Athena</p>
        <p className="mt-0.5 text-xs leading-snug text-fg-2">{caption}</p>
      </div>
    </div>
  );
}
