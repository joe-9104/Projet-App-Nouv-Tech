"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Eye,
  EyeOff,
  FileText,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Wordmark } from "@/components/brand";
import { useFocusMode } from "@/components/focus/FocusModeProvider";
import { FocusObjectiveSelector } from "@/components/focus/FocusObjectiveSelector";
import { FocusTimer } from "@/components/focus/FocusTimer";
import { FocusTimerControls } from "@/components/focus/FocusTimerControls";
import { FocusSessionSummary } from "@/components/focus/FocusSessionSummary";
import { FocusBreakScreen } from "@/components/focus/FocusBreakScreen";
import { FocusCompanion } from "@/components/focus/FocusCompanion";
import { FocusMusicControls } from "@/components/focus/FocusMusicControls";
import { FocusHistory } from "@/components/focus/FocusHistory";
import { FocusInsights } from "@/components/focus/FocusInsights";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function FocusModePage() {
  const {
    snapshot,
    remainingMs,
    progressRatio,
    sessions,
    insights,
    backendAvailable,
    distractionFree,
    tabReturnNotice,
    dismissTabReturnNotice,
    setDistractionFree,
  } = useFocusMode();

  const [historyOpen, setHistoryOpen] = useState(false);

  const { phase, config, objective, cycleCount } = snapshot;
  const isBreak = phase === "break";
  const isActiveTimer = phase === "focusing" || phase === "paused";
  const zenDimmed = distractionFree && phase === "focusing";

  return (
    <div
      data-testid="focus-mode-room"
      className={cn(
        "relative flex min-h-dvh flex-col justify-between transition-colors duration-500",
        isBreak
          ? "bg-[radial-gradient(ellipse_at_top,rgba(39,134,107,0.08),transparent_62%)] bg-canvas"
          : "bg-[radial-gradient(ellipse_at_top,rgba(245,185,27,0.08),transparent_58%)] bg-canvas",
      )}
    >
      {/* TOP AREA: Calm Distraction-Free Header */}
      <header
        className={cn(
          "flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line/80 bg-canvas/85 px-4 backdrop-blur-md transition-opacity duration-300 sm:px-8",
          zenDimmed && "opacity-40 hover:opacity-100",
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Wordmark size="sm" tone="dark" />
          <span aria-hidden className="h-4 w-px bg-line" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-line bg-gold-tint/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-gold-ink">
            <span
              aria-hidden
              className={cn(
                "size-1.5 rounded-full bg-gold",
                phase === "focusing" && "animate-pulse motion-reduce:animate-none",
              )}
            />
            Focus Mode
          </span>
          {objective.subject.trim() && phase !== "setup" && (
            <span className="hidden truncate text-xs font-medium text-fg-2 md:inline">
              · {objective.subject}
              {objective.chapter.trim() ? ` — ${objective.chapter}` : ""}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setDistractionFree(!distractionFree)}
            aria-pressed={distractionFree}
            title="Toggle ultra-minimal Distraction-Free view"
            className={cn(
              "hidden h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors sm:inline-flex",
              distractionFree
                ? "border-gold-line bg-gold-tint text-gold-ink"
                : "border-line bg-surface text-fg-2 hover:text-fg",
            )}
          >
            {distractionFree ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            <span>Zen</span>
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            data-testid="focus-history-trigger"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-fg-2 transition-colors hover:border-[#d2d2ce] hover:text-fg"
          >
            <BarChart3 className="size-3.5 text-gold-ink" />
            <span className="hidden sm:inline">History</span>
            {insights.completedSessionsCount > 0 && (
              <span className="rounded-full bg-gold-tint px-1.5 font-mono text-[10px] font-semibold text-gold-ink">
                {insights.completedSessionsCount}
              </span>
            )}
          </button>

          <Link
            href="/dashboard"
            data-testid="focus-exit-button"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-fg transition-colors hover:border-ink hover:bg-ink hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
            <span>Exit</span>
          </Link>
        </div>
      </header>

      {/* Gentle non-nagging Stay Focused notice when returning to tab */}
      <AnimatePresence>
        {tabReturnNotice && phase === "focusing" && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mx-auto mt-3 flex max-w-md items-center gap-2.5 rounded-full border border-gold-line bg-gold-tint px-4 py-1.5 text-xs font-medium text-gold-ink shadow-xs"
          >
            <Sparkles className="size-3.5 shrink-0" />
            <span>Welcome back — stay focused on your objective.</span>
            <button
              type="button"
              onClick={dismissTabReturnNotice}
              aria-label="Dismiss focus reminder"
              className="rounded-full p-0.5 hover:bg-gold/25"
            >
              <X className="size-3" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CENTER AREA: Setup / Active Timer / Completion / Break */}
      <main className="mx-auto flex w-full max-w-[960px] flex-1 flex-col items-center justify-center px-4 py-8 sm:px-8">
        <AnimatePresence mode="wait" initial={false}>
          {phase === "setup" && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24 }}
              className="w-full"
            >
              <FocusObjectiveSelector />
            </motion.div>
          )}

          {isActiveTimer && (
            <motion.div
              key="timer"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.28 }}
              className="flex w-full flex-col items-center gap-6 text-center"
            >
              {/* Current Task & Subject */}
              <div className="max-w-2xl space-y-2">
                {objective.subject.trim() && (
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-gold-ink sm:text-[13px]">
                    {objective.subject}
                    {objective.chapter.trim() ? ` · ${objective.chapter}` : ""}
                  </p>
                )}
                <h1
                  data-testid="focus-active-objective"
                  className="text-balance text-2xl font-semibold leading-tight tracking-[-0.025em] text-fg sm:text-[30px]"
                >
                  {objective.objectiveText.trim() || "Deep focused study session"}
                </h1>
                {objective.documentId && objective.documentName && (
                  <Link
                    href={`/workspace/${objective.documentId}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-fg-2 transition-colors hover:border-gold-line hover:text-fg"
                  >
                    <FileText className="size-3.5 text-gold-ink" />
                    <span className="max-w-[280px] truncate">{objective.documentName}</span>
                  </Link>
                )}
              </div>

              {/* Centerpiece Circular Gold Focus Timer */}
              <FocusTimer
                remainingMs={remainingMs}
                progressRatio={progressRatio}
                phase={phase}
                mode={config.mode}
                cycleCount={cycleCount}
              />

              {/* Primary Play / Pause / End Controls */}
              <FocusTimerControls />
            </motion.div>
          )}

          {phase === "completed" && (
            <motion.div
              key="completed"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <FocusSessionSummary />
            </motion.div>
          )}

          {phase === "break" && (
            <motion.div
              key="break"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <FocusBreakScreen />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* BOTTOM AREA: Companion + Focus Stats + Global Study Music Controls */}
      <footer
        className={cn(
          "border-t border-line/70 bg-canvas/85 px-4 py-4 backdrop-blur-md transition-opacity duration-300 sm:px-8 sm:py-5",
          zenDimmed && "opacity-30 hover:opacity-100",
        )}
      >
        <div className="mx-auto flex w-full max-w-[1260px] flex-col items-center justify-between gap-4 lg:flex-row">
          <FocusCompanion phase={phase} distracted={tabReturnNotice} />

          <div className="flex flex-wrap items-center justify-center gap-3.5">
            <div className="hidden items-center gap-3.5 rounded-2xl border border-line bg-surface/95 px-4 py-3 font-mono text-xs text-fg-2 shadow-xs xl:flex">
              <span>
                Week:{" "}
                <strong className="font-semibold text-fg">
                  {insights.totalMinutesThisWeek} min
                </strong>
              </span>
              <span aria-hidden className="h-3.5 w-px bg-line" />
              <span>
                Sessions:{" "}
                <strong className="font-semibold text-fg">
                  {insights.completedSessionsCount}
                </strong>
              </span>
            </div>

            <FocusMusicControls />
          </div>
        </div>
      </footer>

      {/* History & Insights Dialog */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent
          title="Focus History & Insights"
          description="Your personal weekly focus cadence and completed sessions"
          className="flex max-h-[85dvh] flex-col gap-5 overflow-y-auto border border-line bg-canvas p-5 sm:max-w-[460px]"
        >
          <div className="border-b border-line pb-3">
            <p className="eyebrow text-gold-ink">Personal Focus Analytics</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-fg">
              Focus History &amp; Insights
            </h2>
          </div>

          <FocusInsights insights={insights} />

          <div className="space-y-2.5 border-t border-line pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-3">
              Recent Sessions
            </h3>
            <FocusHistory sessions={sessions} backendAvailable={backendAvailable} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
