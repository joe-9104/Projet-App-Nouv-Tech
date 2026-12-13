"use client";

import { motion } from "motion/react";
import { formatClock } from "@/lib/focus/focus-timer";
import type { FocusModeKind, FocusPhase } from "@/lib/focus/focus-types";
import { cn } from "@/lib/utils";

interface FocusTimerProps {
  remainingMs: number;
  progressRatio: number;
  phase: FocusPhase;
  mode: FocusModeKind;
  cycleCount: number;
  isBreak?: boolean;
}

const RADIUS = 128;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const MODE_LABELS: Record<FocusModeKind, string> = {
  pomodoro: "Pomodoro",
  deep_work: "Deep Work",
  custom: "Custom Session",
};

export function FocusTimer({
  remainingMs,
  progressRatio,
  phase,
  mode,
  cycleCount,
  isBreak = false,
}: FocusTimerProps) {
  const dashOffset = CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, progressRatio)));
  const isRunning = phase === "focusing" || phase === "break";
  const isPaused = phase === "paused";

  const statusText = isBreak
    ? "Recharge Break"
    : isPaused
      ? "Paused"
      : isRunning
        ? "In Focus"
        : "Ready";

  return (
    <div
      className="relative flex items-center justify-center select-none"
      data-testid="focus-timer"
    >
      {/* Soft warm atmospheric halo */}
      <motion.div
        aria-hidden="true"
        animate={
          isRunning
            ? { scale: [0.97, 1.03, 0.97], opacity: [0.45, 0.8, 0.45] }
            : { scale: 1, opacity: 0.35 }
        }
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
        className={cn(
          "pointer-events-none absolute size-[300px] rounded-full blur-2xl sm:size-[360px]",
          isBreak
            ? "bg-[radial-gradient(circle,rgba(39,134,107,0.16),transparent_70%)]"
            : "bg-[radial-gradient(circle,rgba(245,185,27,0.18),transparent_70%)]",
        )}
      />

      <div className="relative flex size-[284px] items-center justify-center sm:size-[338px]">
        <svg
          viewBox="0 0 296 296"
          className="size-full -rotate-90 overflow-visible"
          aria-hidden="true"
        >
          {/* Subtle architectural outer hairline ring */}
          <circle
            cx="148"
            cy="148"
            r={RADIUS + 12}
            fill="none"
            stroke="currentColor"
            className="text-line/70"
            strokeWidth="1"
            strokeDasharray="3 7"
          />

          {/* Track circle */}
          <circle
            cx="148"
            cy="148"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            className="text-line"
            strokeWidth="6"
          />

          {/* Active Athenia gold (or calm break sage) progress arc */}
          <motion.circle
            cx="148"
            cy="148"
            r={RADIUS}
            fill="none"
            stroke={isBreak ? "#27866B" : "#F5B91B"}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          />
        </svg>

        {/* Centered Time & Status Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]",
              isBreak
                ? "border-success/30 bg-success-bg text-success"
                : isPaused
                  ? "border-line bg-canvas text-fg-2"
                  : "border-gold-line bg-gold-tint text-gold-ink",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                isBreak
                  ? "bg-success"
                  : isRunning
                    ? "bg-gold animate-pulse motion-reduce:animate-none"
                    : "bg-fg-3",
              )}
            />
            {statusText}
          </span>

          <p
            data-testid="focus-timer-clock"
            aria-live="off"
            className="mt-3 font-mono text-[56px] font-semibold leading-none tracking-[-0.04em] tabular text-fg sm:text-[68px]"
          >
            {formatClock(remainingMs)}
          </p>

          <p className="mt-3 font-mono text-xs text-fg-3">
            {MODE_LABELS[mode]}
            {mode === "pomodoro" ? ` · Cycle ${cycleCount + 1}` : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
