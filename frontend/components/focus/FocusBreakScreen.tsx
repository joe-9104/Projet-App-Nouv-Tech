"use client";

import { Droplets, Eye, Footprints, Play, Wind } from "lucide-react";
import { motion } from "motion/react";
import { useFocusMode } from "@/components/focus/FocusModeProvider";
import { FocusTimer } from "@/components/focus/FocusTimer";
import { Button } from "@/components/ui/button";

const RECHARGE_TIPS = [
  { icon: Wind, label: "Stretch your shoulders & neck" },
  { icon: Droplets, label: "Drink a glass of water" },
  { icon: Eye, label: "Rest your eyes (look 20 ft away)" },
  { icon: Footprints, label: "Take a short walk around the room" },
];

export function FocusBreakScreen() {
  const { snapshot, remainingMs, progressRatio, skipBreak, continueNextSession } =
    useFocusMode();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      data-testid="focus-break-screen"
      className="mx-auto flex w-full max-w-[620px] flex-col items-center gap-6 text-center"
    >
      <div>
        <p className="eyebrow text-success">Recharge Break</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-fg">
          Step back for a moment
        </h2>
        <p className="mt-1 text-sm text-fg-2">
          Short breaks consolidate what you just learned and keep focus sharp.
        </p>
      </div>

      <FocusTimer
        remainingMs={remainingMs}
        progressRatio={progressRatio}
        phase={snapshot.phase}
        mode={snapshot.config.mode}
        cycleCount={snapshot.cycleCount}
        isBreak
      />

      {/* Gentle Recharge Suggestions */}
      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
        {RECHARGE_TIPS.map((tip) => {
          const Icon = tip.icon;
          return (
            <div
              key={tip.label}
              className="flex items-center gap-2.5 rounded-xl border border-line bg-surface/90 px-3.5 py-2.5 text-left text-xs text-fg-2"
            >
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-success-bg text-success">
                <Icon className="size-3.5" aria-hidden />
              </div>
              <span>{tip.label}</span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button
          type="button"
          variant="gold"
          size="lg"
          onClick={continueNextSession}
          className="rounded-full font-semibold"
        >
          <Play className="size-3.5 fill-current" />
          Start Next Focus Block
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={skipBreak}
          data-testid="focus-skip-break"
          className="rounded-full"
        >
          Back to Setup
        </Button>
      </div>
    </motion.div>
  );
}
