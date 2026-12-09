"use client";

import Link from "next/link";
import { ArrowRight, BrainCircuit, History, Info, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { useLearnerModel } from "@/features/analytics/use-learner-model";
import { useEvaluationHistory } from "@/features/quizzes/use-evaluation-history";
import { MasteryBadge, ConfidenceMeter } from "@/components/analytics/mastery-badges";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Surface, SectionHeader } from "@/components/ui/surface";
import { timeAgo } from "@/lib/utils";

export function PedagogicalProfileSection() {
  const model = useLearnerModel("all");
  const history = useEvaluationHistory();

  const hasData = history.summary.totalEvaluations > 0 || model.allConcepts.length > 0;
  const strongConcepts = model.strongConcepts.slice(0, 4);
  const weakConcepts = model.weakConcepts.slice(0, 4);
  const latestEval = history.records[0] ?? null;

  if (model.isLoading || history.isLoading) {
    return (
      <Surface className="p-6">
        <div className="space-y-3">
          <div className="skeleton h-4 w-44 rounded" />
          <div className="skeleton h-6 w-72 rounded" />
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <div className="skeleton h-20 rounded-xl" />
            <div className="skeleton h-20 rounded-xl" />
            <div className="skeleton h-20 rounded-xl" />
            <div className="skeleton h-20 rounded-xl" />
          </div>
        </div>
      </Surface>
    );
  }

  if (!hasData) {
    return (
      <Surface className="p-6">
        <SectionHeader
          eyebrow="System C · Pedagogical Profile"
          title="Learning profile & estimated mastery"
          description="Your personal academic model builds automatically from your real completed evaluations."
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
            <Badge tone="success">Live</Badge>
          </span>
        }
        description="Summary of your completed evaluations, calibrated concept mastery, strengths, and priority revision areas."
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

      <div className="mt-5 grid divide-y divide-line rounded-xl border border-line bg-canvas/55 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs text-fg-2">Completed evaluations</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular text-fg">
            {history.summary.totalEvaluations}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">
            {history.summary.averageScore !== null ? `Avg ${history.summary.averageScore}%` : "No scores yet"}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-fg-2">Estimated mastery</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular text-fg">
            {model.calibratedAverage !== null ? `${model.calibratedAverage}%` : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">
            Across {model.distribution.calibrated}/{model.distribution.total} calibrated
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-fg-2">Strong concepts</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular text-success">{strongConcepts.length}</p>
          <p className="mt-0.5 text-[11px] text-fg-3">≥ 80% accuracy</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-fg-2">Latest evaluation</p>
          <p className="mt-1 truncate text-sm font-semibold text-fg">
            {latestEval ? latestEval.title : "None yet"}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-fg-3">
            {latestEval ? timeAgo(latestEval.completedAt) : "—"}
          </p>
        </div>
      </div>

      {(strongConcepts.length > 0 || weakConcepts.length > 0) && (
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-line-subtle bg-surface p-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-success">
              <TrendingUp className="size-3.5" aria-hidden />
              Strong concepts
            </p>
            {strongConcepts.length === 0 ? (
              <p className="text-xs text-fg-3">No concepts have reached high mastery yet.</p>
            ) : (
              <div className="divide-y divide-line-subtle">
                {strongConcepts.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-fg">{c.name}</p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <ConfidenceMeter level={c.confidence} className="text-[11px]" />
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs font-semibold tabular text-fg">{c.accuracy}%</span>
                      <MasteryBadge state={c.state} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-line-subtle bg-surface p-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-danger-ink">
              <TrendingDown className="size-3.5" aria-hidden />
              Concepts requiring improvement
            </p>
            {weakConcepts.length === 0 ? (
              <p className="text-xs text-fg-3">No weak concepts identified yet.</p>
            ) : (
              <div className="divide-y divide-line-subtle">
                {weakConcepts.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-fg">{c.name}</p>
                      <span className="font-mono text-[11px] text-fg-3">{c.observations} obs</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs font-semibold tabular text-fg">{c.accuracy}%</span>
                      <MasteryBadge state={c.state} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-line-subtle bg-canvas px-3.5 py-2.5 text-xs leading-5 text-fg-2">
        <Info className="mt-0.5 size-3.5 shrink-0 text-gold-ink" aria-hidden />
        <span>
          Estimated from the available learning evidence. This is not a definitive measurement of academic mastery. Concepts with fewer than 3 observations remain classified as <strong className="font-medium text-fg">Unknown</strong>.
        </span>
      </div>
    </Surface>
  );
}
