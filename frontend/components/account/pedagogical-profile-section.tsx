"use client";

import Link from "next/link";
import { ArrowRight, BrainCircuit, History, Info, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { useLearnerDataMode } from "@/features/analytics/use-data-mode";
import { PreviewBadge } from "@/components/preview";
import { MasteryBadge, ConfidenceMeter } from "@/components/analytics/mastery-badges";
import { Button } from "@/components/ui/button";
import { Surface, SectionHeader } from "@/components/ui/surface";
import { previewActivity, previewConcepts, previewCourses } from "@/mocks/learning";
import { masteryState } from "@/lib/mastery";
import { timeAgo } from "@/lib/utils";

export function PedagogicalProfileSection() {
  const { isZeroHistory } = useLearnerDataMode();

  const calibrated = previewConcepts.filter((c) => masteryState(c.accuracy, c.observations) !== "unknown");
  const estimatedMastery =
    calibrated.length > 0
      ? Math.round((calibrated.reduce((sum, c) => sum + (c.accuracy ?? 0), 0) / calibrated.length) * 10) / 10
      : null;
  const strongConcepts = calibrated
    .filter((c) => masteryState(c.accuracy, c.observations) === "high")
    .sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0))
    .slice(0, 4);
  const weakConcepts = calibrated
    .filter((c) => masteryState(c.accuracy, c.observations) === "low" || masteryState(c.accuracy, c.observations) === "developing")
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0))
    .slice(0, 4);
  const latestActivity = previewActivity[0];

  if (isZeroHistory) {
    return (
      <Surface className="p-6">
        <SectionHeader
          eyebrow="System C · Pedagogical Profile"
          title="Learning profile & estimated mastery"
          description="Your personal academic model builds automatically as you complete evaluations."
          action={
            <Button asChild variant="secondary" size="xs">
              <Link href="/quizzes/history">
                <History className="size-3.5" />
                Evaluation history
              </Link>
            </Button>
          }
        />

        <div className="mt-5 rounded-xl border border-dashed border-line bg-canvas/70 px-6 py-8 text-center">
          <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl border border-gold-line bg-gold-tint text-ink">
            <BrainCircuit className="size-5" />
          </div>
          <h3 className="text-[15px] font-semibold text-fg">No learning history yet</h3>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-5 text-fg-2">
            You have completed <span className="font-mono font-semibold text-fg">0</span> evaluations so far. Once you finish your first diagnostic quiz, Athenia will estimate concept mastery, identify strengths and gaps, and personalize your study plan.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Button asChild variant="gold" size="sm">
              <Link href="/quizzes">
                <Sparkles />
                Take first diagnostic quiz
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/documents?upload=1">Upload a course PDF</Link>
            </Button>
          </div>
        </div>

        <p className="mt-4 flex items-start gap-2 text-xs text-fg-2">
          <Info className="mt-0.5 size-3.5 shrink-0 text-fg-3" aria-hidden />
          <span>Estimated from the available learning evidence. This is not a definitive measurement of academic mastery.</span>
        </p>
      </Surface>
    );
  }

  return (
    <Surface className="p-6">
      <SectionHeader
        eyebrow="System C · Pedagogical Profile"
        title={
          <span className="inline-flex items-center gap-2">
            Learning profile &amp; estimated mastery
            <PreviewBadge feature="analytics" />
          </span>
        }
        description="Summary of completed evaluations, calibrated concept mastery, strengths, and priority revision areas."
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary" size="xs">
              <Link href="/quizzes/history">
                <History className="size-3.5" />
                Evaluation history
              </Link>
            </Button>
            <Button asChild variant="secondary" size="xs">
              <Link href="/analytics">
                Full analytics
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        }
      />

      {/* Compact pedagogical metrics ribbon */}
      <div className="mt-5 grid divide-y divide-line rounded-xl border border-line bg-canvas/55 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs text-fg-2">Completed evaluations</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular text-fg">12</p>
          <p className="mt-0.5 text-[11px] text-fg-3">Recent avg 82%</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-fg-2">Estimated mastery</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular text-fg">
            {estimatedMastery !== null ? `${estimatedMastery.toFixed(1)}%` : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">
            Across {calibrated.length}/{previewConcepts.length} calibrated
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-fg-2">Strong concepts</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular text-success">{strongConcepts.length}</p>
          <p className="mt-0.5 text-[11px] text-fg-3">≥ 80% accuracy</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-fg-2">Latest activity</p>
          <p className="mt-1 truncate text-sm font-semibold text-fg">{latestActivity.title}</p>
          <p className="mt-0.5 font-mono text-[11px] text-fg-3">{timeAgo(latestActivity.when)}</p>
        </div>
      </div>

      {/* Strong vs. Needs Improvement split */}
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-line-subtle bg-surface p-4">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-success">
            <TrendingUp className="size-3.5" aria-hidden />
            Strong concepts
          </p>
          <div className="divide-y divide-line-subtle">
            {strongConcepts.map((c) => {
              const course = previewCourses.find((cr) => cr.id === c.courseId);
              const state = masteryState(c.accuracy, c.observations);
              return (
                <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-fg">{c.name}</p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="font-mono text-[11px] text-fg-3">{course?.code}</span>
                      <ConfidenceMeter level={c.confidence} className="text-[11px]" />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs font-semibold tabular text-fg">{c.accuracy}%</span>
                    <MasteryBadge state={state} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-line-subtle bg-surface p-4">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-danger-ink">
            <TrendingDown className="size-3.5" aria-hidden />
            Concepts requiring improvement
          </p>
          <div className="divide-y divide-line-subtle">
            {weakConcepts.map((c) => {
              const course = previewCourses.find((cr) => cr.id === c.courseId);
              const state = masteryState(c.accuracy, c.observations);
              return (
                <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-fg">{c.name}</p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="font-mono text-[11px] text-fg-3">{course?.code}</span>
                      <span className="font-mono text-[11px] text-fg-3">{c.observations} obs</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs font-semibold tabular text-fg">{c.accuracy}%</span>
                    <MasteryBadge state={state} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mandatory PFA epistemic qualification */}
      <div className="mt-4 flex items-start gap-2 rounded-lg border border-line-subtle bg-canvas px-3.5 py-2.5 text-xs leading-5 text-fg-2">
        <Info className="mt-0.5 size-3.5 shrink-0 text-gold-ink" aria-hidden />
        <span>
          Estimated from the available learning evidence. This is not a definitive measurement of academic mastery. Concepts with fewer than 3 observations remain classified as <strong className="font-medium text-fg">Unknown</strong>.
        </span>
      </div>
    </Surface>
  );
}

