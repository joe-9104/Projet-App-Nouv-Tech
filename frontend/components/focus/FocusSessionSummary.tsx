"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, Coffee, Play, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useFocusMode } from "@/components/focus/FocusModeProvider";
import { CompanionCharacter } from "@/components/companion/CompanionCharacter";
import { useCompanion } from "@/components/companion/CompanionProvider";
import { Button } from "@/components/ui/button";

export function FocusSessionSummary() {
  const { snapshot, startBreak, continueNextSession, returnToSetup } = useFocusMode();
  const { level } = useCompanion();
  const { config, objective, lastAwardedXp, lastBackendSynced } = snapshot;

  const isLongBreak =
    config.mode === "pomodoro" &&
    snapshot.cycleCount > 0 &&
    snapshot.cycleCount % config.cyclesBeforeLongBreak === 0;
  const breakMins = isLongBreak ? config.longBreakMinutes : config.breakMinutes;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      data-testid="focus-session-summary"
      className="mx-auto w-full max-w-[540px] rounded-2xl border border-gold-line/80 bg-surface p-6 text-center shadow-md sm:p-8"
    >
      <div className="flex justify-center">
        <CompanionCharacter emotion="celebrating" level={level} size="md" />
      </div>

      <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-bg px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-success">
        <CheckCircle2 className="size-3" />
        Session Complete
      </span>

      <h2 className="mt-3 text-[24px] font-semibold tracking-[-0.025em] text-fg sm:text-[28px]">
        Great work. Time to recharge.
      </h2>
      <p className="mt-1.5 text-sm text-fg-2">
        You stayed committed to your study room and finished a focused block.
      </p>

      {/* Real Session Details */}
      <div className="mt-5 grid grid-cols-1 gap-2.5 rounded-xl border border-line bg-canvas/80 p-4 text-left sm:grid-cols-2">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-fg-3">
            Completed Duration
          </p>
          <p className="mt-0.5 font-mono text-base font-semibold text-fg">
            {config.focusMinutes} min
          </p>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-fg-3">
            Subject
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-fg">
            {objective.subject.trim() || "Focused Study"}
          </p>
        </div>

        {objective.objectiveText.trim() && (
          <div className="sm:col-span-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-fg-3">
              Objective
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-fg-2">
              {objective.objectiveText}
            </p>
          </div>
        )}
      </div>

      {/* Honest Gamification Status (never fabricates XP) */}
      <div className="mt-4 rounded-xl border border-gold-line/70 bg-gold-tint/55 px-4 py-3 text-xs">
        {lastBackendSynced && typeof lastAwardedXp === "number" ? (
          <p className="inline-flex items-center gap-1.5 font-semibold text-gold-ink">
            <Sparkles className="size-3.5" />
            +{lastAwardedXp} verified XP recorded in your Academic XP Ledger
          </p>
        ) : (
          <p className="text-fg-2">
            Session saved in your Focus History. Verified XP sync activates once{" "}
            <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px] text-fg">
              POST /api/focus/sessions/complete/
            </code>{" "}
            is enabled on the backend.
          </p>
        )}
      </div>

      {/* Next Actions */}
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
        <Button
          type="button"
          variant="gold"
          size="lg"
          onClick={startBreak}
          data-testid="focus-start-break"
          className="rounded-full font-semibold"
        >
          <Coffee className="size-4" />
          Start {breakMins}-min Break
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={continueNextSession}
          className="rounded-full"
        >
          <Play className="size-3.5 fill-current" />
          Continue Studying
        </Button>
      </div>

      <div className="mt-4 flex items-center justify-center gap-4 text-xs text-fg-3">
        <button
          type="button"
          onClick={returnToSetup}
          className="underline-offset-4 hover:text-fg hover:underline"
        >
          Change objective
        </button>
        <span aria-hidden>·</span>
        <Link
          href={objective.documentId ? `/workspace/${objective.documentId}` : "/dashboard"}
          className="inline-flex items-center gap-1 underline-offset-4 hover:text-fg hover:underline"
        >
          <ArrowLeft className="size-3" />
          Return to workspace
        </Link>
      </div>
    </motion.div>
  );
}
