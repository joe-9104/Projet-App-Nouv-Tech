"use client";

import { Play, X } from "lucide-react";
import { MAIN_TOUR_STEPS } from "@/components/guided-tour/tour-config";

export interface GuidedTourProgressProps {
  interruptedStepIndex: number | null;
  isRunning: boolean;
  onResume: () => void;
  onDismiss: () => void;
}

export function GuidedTourProgress({
  interruptedStepIndex,
  isRunning,
  onResume,
  onDismiss,
}: GuidedTourProgressProps) {
  if (isRunning || interruptedStepIndex === null) return null;

  const stepNum = Math.min(interruptedStepIndex + 1, MAIN_TOUR_STEPS.length);

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-2.5 rounded-full border border-line bg-surface py-1.5 pl-3 pr-2 text-xs shadow-md"
    >
      <span className="size-2 rounded-full bg-gold" aria-hidden />
      <span className="font-medium text-fg">
        Tour paused ({stepNum}/{MAIN_TOUR_STEPS.length})
      </span>
      <button
        type="button"
        onClick={onResume}
        className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-graphite focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <Play className="size-2.5 fill-current" aria-hidden />
        Resume
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss paused tour indicator"
        className="rounded-full p-1 text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
