"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, Play, SlidersHorizontal, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SectionHeader, Surface } from "@/components/ui/surface";
import { CURATED_ASSESSMENT_PRESETS } from "@/features/quizzes/course-materials";
import type { CompletedQuizAttempt, CuratedAssessmentPreset } from "@/features/quizzes/quiz-types";
import { formatDurationHuman } from "@/features/quizzes/quiz-store";
import { timeAgo } from "@/lib/utils";

interface QuizRecommendedSectionProps {
  attempts: CompletedQuizAttempt[];
  onQuickStartPreset: (preset: CuratedAssessmentPreset) => void;
  onLoadPresetIntoStudio: (preset: CuratedAssessmentPreset) => void;
}

const PRIORITY_BADGE: Record<
  CuratedAssessmentPreset["priority"],
  { label: string; tone: "danger" | "gold" | "info" }
> = {
  high: { label: "High priority", tone: "danger" },
  medium: { label: "Recommended", tone: "gold" },
  diagnostic: { label: "Diagnostic", tone: "info" },
};

export function QuizRecommendedSection({
  attempts,
  onQuickStartPreset,
  onLoadPresetIntoStudio,
}: QuizRecommendedSectionProps) {
  return (
    <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left 7 cols: Recommended Targeted Drills */}
      <div className="space-y-4 lg:col-span-7">
        <SectionHeader
          eyebrow="Adaptive Queue"
          title="Recommended Targeted Drills"
          description="Calibrated from your concept accuracy, observation count, and recent error patterns."
        />

        <Surface className="divide-y divide-line overflow-hidden">
          {CURATED_ASSESSMENT_PRESETS.map((preset) => {
            const p = PRIORITY_BADGE[preset.priority];
            const matchingAttempt = attempts.find(
              (a) =>
                a.quiz.courseId === preset.courseId &&
                a.quiz.targetConceptIds.some((cid) => preset.conceptIds.includes(cid)),
            );
            const displayScore = matchingAttempt?.scorePercent ?? preset.lastScorePercent;
            const reportAttemptId = matchingAttempt?.id ?? preset.lastAttemptId;

            return (
              <div
                key={preset.id}
                className="flex flex-col gap-3.5 p-4 transition-colors hover:bg-canvas/50 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-fg-2">
                      {preset.courseCode}
                    </span>
                    <Badge tone={p.tone}>{p.label}</Badge>
                    {typeof displayScore === "number" && (
                      <Badge tone={displayScore >= 80 ? "success" : "warning"} className="tabular">
                        Last: {displayScore}%
                      </Badge>
                    )}
                  </div>

                  <h3 className="text-[15px] font-semibold leading-5 text-fg">{preset.title}</h3>
                  <p className="text-[13px] leading-5 text-fg-2">{preset.reason}</p>

                  <div className="flex flex-wrap items-center gap-3 pt-0.5 font-mono text-[11px] text-fg-3 tabular">
                    <span>{preset.questionCount} questions</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3" aria-hidden />~{preset.estimatedMinutes}m
                    </span>
                    {reportAttemptId && (
                      <>
                        <span>·</span>
                        <Link
                          href={`/quizzes/results?attemptId=${encodeURIComponent(reportAttemptId)}`}
                          className="font-sans font-medium text-fg underline decoration-line underline-offset-4 hover:decoration-gold"
                        >
                          View last report
                        </Link>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onLoadPresetIntoStudio(preset)}
                    title="Prefill configuration studio with this drill"
                  >
                    <SlidersHorizontal className="size-3.5" aria-hidden />
                    Configure
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onQuickStartPreset(preset)}
                  >
                    <Play className="size-3.5 fill-current" aria-hidden />
                    Start Drill
                  </Button>
                </div>
              </div>
            );
          })}
        </Surface>
      </div>

      {/* Right 5 cols: Recent Assessment Reports */}
      <div className="space-y-4 lg:col-span-5">
        <SectionHeader
          eyebrow="History"
          title="Recent Assessment Reports"
          description="Review concept breakdowns, error explanations, and page citations."
          action={
            <Button variant="link" size="sm" asChild>
              <Link href="/quizzes/results">
                Latest report <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </Button>
          }
        />

        <Surface className="divide-y divide-line overflow-hidden">
          {attempts.slice(0, 5).map((attempt) => {
            const strongScore = attempt.scorePercent >= 80;
            const mediumScore = attempt.scorePercent >= 55 && attempt.scorePercent < 80;

            return (
              <Link
                key={attempt.id}
                href={`/quizzes/results?attemptId=${encodeURIComponent(attempt.id)}`}
                className="group flex items-center justify-between gap-4 p-4 transition-colors hover:bg-canvas/60"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-medium text-fg-2">
                      {attempt.quiz.courseCode}
                    </span>
                    {attempt.isSample ? (
                      <Badge tone="gold">Sample report</Badge>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-fg-3">
                        <CheckCircle2 className="size-3 text-success" aria-hidden />
                        {timeAgo(attempt.completedAt)}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm font-medium text-fg group-hover:text-ink">
                    {attempt.quiz.title}
                  </p>
                  <p className="font-mono text-[11px] text-fg-3 tabular">
                    {attempt.correctCount}/{attempt.totalCount} correct ·{" "}
                    {formatDurationHuman(attempt.durationSeconds)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span
                    className={
                      strongScore
                        ? "rounded-md bg-success-bg px-2.5 py-1 font-mono text-sm font-semibold tabular text-success"
                        : mediumScore
                          ? "rounded-md bg-warning-bg px-2.5 py-1 font-mono text-sm font-semibold tabular text-warning-ink"
                          : "rounded-md bg-danger-bg px-2.5 py-1 font-mono text-sm font-semibold tabular text-danger-ink"
                    }
                  >
                    {attempt.scorePercent}%
                  </span>
                  <ArrowRight
                    className="size-4 text-fg-3 transition-transform group-hover:translate-x-0.5 group-hover:text-fg"
                    aria-hidden
                  />
                </div>
              </Link>
            );
          })}

          <div className="bg-canvas/50 px-4 py-3 text-xs text-fg-2">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-gold-ink" aria-hidden />
              Completed sessions are stored locally in your browser until{" "}
              <code className="font-mono text-[11px] text-fg">GET /api/quizzes/&lt;id&gt;/results/</code>{" "}
              is online.
            </span>
          </div>
        </Surface>
      </div>
    </section>
  );
}
