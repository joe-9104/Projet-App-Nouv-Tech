"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Flag,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionHeader, Surface } from "@/components/ui/surface";
import { Skeleton } from "@/components/ui/states";
import { PreviewBadge, PreviewBanner } from "@/components/preview";
import { ConfidenceMeter, MasteryBadge } from "@/components/analytics/mastery-badges";
import { Enter } from "@/components/motion";
import {
  computeConceptBreakdown,
  createActiveSession,
  formatDurationHuman,
  loadCompletedAttempts,
  loadStudyPlanConceptQueue,
  SAMPLE_COMPLETED_ATTEMPT,
  saveActiveSession,
  toggleStudyPlanConcept,
} from "@/features/quizzes/quiz-store";
import { DIFFICULTY_META, type CompletedQuizAttempt } from "@/features/quizzes/quiz-types";
import { MIN_OBSERVATIONS } from "@/lib/mastery";
import { cn, formatDate } from "@/lib/utils";
import { QuizQuestionReview } from "./quiz-question-review";

const QuizConceptChart = dynamic(() => import("./quiz-concept-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full rounded-lg" />,
});

const emptySubscribe = () => () => {};

function formatPageRange(minPage: number, maxPage: number): string {
  return minPage === maxPage ? `Page ${minPage}` : `Pages ${minPage}–${maxPage}`;
}

export function QuizResultsClient({
  initialAttemptId,
}: {
  initialAttemptId?: string;
}) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [storedAttempts] = useState<CompletedQuizAttempt[]>(() => loadCompletedAttempts());
  const [manualSelectedId, setManualSelectedId] = useState<string | null>(null);
  const [studyPlanQueue, setStudyPlanQueue] = useState<string[]>(() =>
    loadStudyPlanConceptQueue(),
  );

  const attempts = useMemo<CompletedQuizAttempt[]>(() => {
    if (!hydrated) return [SAMPLE_COMPLETED_ATTEMPT];
    return storedAttempts.length > 0
      ? [...storedAttempts, SAMPLE_COMPLETED_ATTEMPT]
      : [SAMPLE_COMPLETED_ATTEMPT];
  }, [hydrated, storedAttempts]);

  const effectiveSelectedId = useMemo(() => {
    if (manualSelectedId && attempts.some((a) => a.id === manualSelectedId)) {
      return manualSelectedId;
    }
    if (initialAttemptId && attempts.some((a) => a.id === initialAttemptId)) {
      return initialAttemptId;
    }
    return attempts[0]?.id ?? SAMPLE_COMPLETED_ATTEMPT.id;
  }, [manualSelectedId, initialAttemptId, attempts]);

  const attempt = useMemo(
    () =>
      attempts.find((a) => a.id === effectiveSelectedId) ??
      attempts[0] ??
      SAMPLE_COMPLETED_ATTEMPT,
    [attempts, effectiveSelectedId],
  );

  const conceptRows = useMemo(() => computeConceptBreakdown(attempt), [attempt]);

  // Honor learner model strictly: <3 cumulative observations are never classified as Strong or Weak mastery
  const strongConcepts = useMemo(
    () =>
      conceptRows.filter(
        (row) => !row.insufficientObservations && row.sessionAccuracy >= 80 && row.mastery === "high",
      ),
    [conceptRows],
  );

  const improvementConcepts = useMemo(
    () =>
      conceptRows.filter(
        (row) =>
          !row.insufficientObservations &&
          (row.sessionAccuracy < 80 || row.mastery === "low" || row.mastery === "developing"),
      ),
    [conceptRows],
  );

  const unknownConcepts = useMemo(
    () => conceptRows.filter((row) => row.insufficientObservations),
    [conceptRows],
  );

  const primaryFocus = improvementConcepts[0] ?? unknownConcepts[0] ?? conceptRows[0];
  const focusPage = primaryFocus?.minPage ?? attempt.quiz.questions[0]?.source.page ?? 1;
  const focusWorkspaceHref = `/workspace/${encodeURIComponent(
    attempt.quiz.workspaceId,
  )}?page=${focusPage}`;

  function handleRetakeQuiz() {
    const freshSession = createActiveSession({
      ...attempt.quiz,
      id: `quiz-${attempt.quiz.courseId}-${Date.now()}`,
    });
    saveActiveSession(freshSession);
    toast("Fresh assessment session started");
    router.push("/quizzes/session");
  }

  function handleToggleStudyPlan(conceptId: string, conceptName: string) {
    const { added, next } = toggleStudyPlanConcept(conceptId);
    setStudyPlanQueue(next);
    toast(
      added ? `Queued "${conceptName}" for Study Plan` : `Removed "${conceptName}" from queue`,
      {
        description: added
          ? "Saved locally — open Study Plan to schedule a targeted review block."
          : undefined,
        action: added
          ? {
              label: "Open Study Plan",
              onClick: () => router.push("/study-plan"),
            }
          : undefined,
      },
    );
  }

  const scoreVerdict =
    attempt.scorePercent >= 80
      ? { label: "Strong command", tone: "success" as const }
      : attempt.scorePercent >= 55
        ? { label: "Developing — targeted review advised", tone: "warning" as const }
        : { label: "Needs foundational review", tone: "danger" as const };

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow={`${attempt.quiz.courseCode} · Diagnostic Learning Report`}
          title={attempt.quiz.title}
          description={`${attempt.quiz.documentTitle} · ${attempt.quiz.chapterLabel}`}
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={handleRetakeQuiz}>
                <RotateCcw className="size-3.5" aria-hidden />
                Retake Quiz
              </Button>
              <Button variant="primary" size="sm" asChild>
                <Link href={`/quizzes?course=${encodeURIComponent(attempt.quiz.courseId)}`}>
                  <Plus className="size-3.5" aria-hidden />
                  New Quiz
                </Link>
              </Button>
            </>
          }
        />
      </Enter>

      <PreviewBanner feature="quizzes" />

      {/* Attempt Switcher if student has local completed attempts alongside the CS 229 sample */}
      {attempts.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-fg-2">Viewing report:</span>
          {attempts.slice(0, 4).map((item) => {
            const active = item.id === attempt.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setManualSelectedId(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 transition-colors",
                  active
                    ? "border-gold-line bg-gold-tint font-medium text-fg"
                    : "border-line bg-surface text-fg-2 hover:text-fg",
                )}
              >
                <span className="font-mono text-[11px]">{item.quiz.courseCode}</span>
                <span className="max-w-[160px] truncate">{item.quiz.title}</span>
                <span className="font-mono text-[11px] tabular text-fg-3">
                  {item.scorePercent}%
                </span>
                {item.isSample && (
                  <span className="rounded bg-surface-2 px-1 font-mono text-[10px] text-fg-3">
                    Sample
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Executive Score Header */}
      <Enter y={6}>
        <Surface className="overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Dark Editorial Score Band */}
            <div className="flex flex-col justify-between gap-6 bg-ink p-6 text-white lg:col-span-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-gold">
                  {attempt.isSample ? "Sample Report · CS 229" : "Completed Assessment"}
                </span>
                <PreviewBadge
                  feature="quizzes"
                  className="border-gold/40 bg-white/10 text-gold"
                />
              </div>

              <div className="flex items-end gap-4">
                <p className="font-mono text-5xl font-semibold leading-none tracking-[-0.04em] text-white tabular sm:text-6xl">
                  {attempt.scorePercent}
                  <span className="text-2xl text-gold">%</span>
                </p>
                <div className="pb-1">
                  <Badge tone={scoreVerdict.tone}>{scoreVerdict.label}</Badge>
                  <p className="mt-1.5 font-mono text-xs text-side-muted tabular">
                    {attempt.correctCount} of {attempt.totalCount} questions correct
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 pt-3.5 text-xs text-side-muted">
                <span>{DIFFICULTY_META[attempt.quiz.difficulty].label}</span>
                <span aria-hidden>·</span>
                <span>Completed {formatDate(attempt.completedAt)}</span>
              </div>
            </div>

            {/* Right 7 Cols: Structured Metrics + Actionable Diagnostic Takeaway */}
            <div className="flex flex-col justify-between divide-y divide-line-subtle lg:col-span-7">
              <div className="grid grid-cols-2 divide-x divide-y divide-line-subtle sm:grid-cols-4 sm:divide-y-0">
                <div className="p-5">
                  <span className="inline-flex items-center gap-1.5 text-xs text-fg-2">
                    <CheckCircle2 className="size-3.5 text-success" aria-hidden />
                    Correct
                  </span>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-fg tabular">
                    {attempt.correctCount}
                  </p>
                </div>

                <div className="p-5">
                  <span className="inline-flex items-center gap-1.5 text-xs text-fg-2">
                    <XCircle className="size-3.5 text-danger" aria-hidden />
                    Incorrect
                  </span>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-fg tabular">
                    {attempt.incorrectCount}
                  </p>
                  {attempt.unansweredCount > 0 && (
                    <p className="mt-0.5 text-[11px] text-fg-3">
                      incl. {attempt.unansweredCount} skipped
                    </p>
                  )}
                </div>

                <div className="p-5">
                  <span className="inline-flex items-center gap-1.5 text-xs text-fg-2">
                    <Clock className="size-3.5 text-fg-3" aria-hidden />
                    Elapsed Time
                  </span>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-fg tabular">
                    {formatDurationHuman(attempt.durationSeconds)}
                  </p>
                </div>

                <div className="p-5">
                  <span className="inline-flex items-center gap-1.5 text-xs text-fg-2">
                    <Flag className="size-3.5 text-gold-ink" aria-hidden />
                    Flagged
                  </span>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-fg tabular">
                    {attempt.flaggedIds.length}
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 bg-canvas/40 p-5 sm:flex-row sm:items-center sm:px-6">
                <div className="space-y-1">
                  <p className="eyebrow">Diagnostic Summary</p>
                  <p className="text-[13px] leading-5 text-fg-2">
                    {improvementConcepts.length > 0 ? (
                      <>
                        Highest-leverage review:{" "}
                        <span className="font-medium text-fg">
                          {improvementConcepts.map((c) => c.conceptName).join(", ")}
                        </span>
                        . Jump directly to{" "}
                        <span className="font-mono text-xs text-fg">
                          {formatPageRange(primaryFocus.minPage, primaryFocus.maxPage)}
                        </span>{" "}
                        in the workspace to close the gap.
                      </>
                    ) : unknownConcepts.length > 0 ? (
                      <>
                        Strong session accuracy, with{" "}
                        <span className="font-medium text-fg">
                          {unknownConcepts.length}{" "}
                          {unknownConcepts.length === 1 ? "concept" : "concepts"}
                        </span>{" "}
                        still under the {MIN_OBSERVATIONS}-observation calibration threshold.
                      </>
                    ) : (
                      <>
                        Every tested concept cleared the 80% high-mastery threshold with calibrated evidence.
                      </>
                    )}
                  </p>
                </div>

                <Button variant="gold" size="sm" asChild className="shrink-0 font-semibold">
                  <Link href={focusWorkspaceHref}>
                    <BookOpen className="size-3.5" aria-hidden />
                    Review {formatPageRange(primaryFocus?.minPage ?? focusPage, primaryFocus?.maxPage ?? focusPage)}
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </Surface>
      </Enter>

      {/* Performance by Concept: Horizontal BarChart + Learner-Model Breakdown */}
      <section aria-label="Performance by concept" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Surface className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-6">
          <SectionHeader
            eyebrow="Concept Profile"
            title="Performance by Concept"
            description="Horizontal accuracy bars colored by learner-model mastery. Concepts with < 3 total observations remain Unknown."
            className="mb-4"
          />
          <QuizConceptChart rows={conceptRows} />
        </Surface>

        <Surface className="flex flex-col overflow-hidden lg:col-span-6">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <SectionHeader
              eyebrow="Learner Model Calibration"
              title="Concept Evidence & Mastery Breakdown"
              description={`At least ${MIN_OBSERVATIONS} cumulative observations are required before mastery is classified.`}
            />
          </div>

          <ul className="divide-y divide-line-subtle">
            {conceptRows.map((row) => (
              <li
                key={row.conceptId}
                className="flex flex-col justify-between gap-2.5 px-5 py-3.5 sm:flex-row sm:items-center sm:px-6"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-fg">
                      {row.conceptName}
                    </span>
                    <span className="font-mono text-xs text-fg-2 tabular">
                      {row.correct}/{row.total} ({row.sessionAccuracy}%)
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-2">
                    {row.insufficientObservations ? (
                      <span className="font-mono text-[11px] text-fg-3 tabular">
                        {row.cumulativeObservations}/{MIN_OBSERVATIONS} total obs · Unknown — insufficient observations
                      </span>
                    ) : (
                      <>
                        <span className="font-mono text-[11px] text-fg-3 tabular">
                          {row.cumulativeObservations} total obs
                          {row.cumulativeAccuracy !== null ? ` · ${row.cumulativeAccuracy}% cumulative` : ""}
                        </span>
                        <ConfidenceMeter level={row.confidence} />
                      </>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {row.insufficientObservations ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-mastery-unknown bg-canvas px-2.5 py-0.5 text-[11px] font-medium text-fg-2">
                      <span
                        aria-hidden
                        className="size-1.5 rounded-full border border-dashed border-fg-3"
                      />
                      Unknown — insufficient observations
                    </span>
                  ) : (
                    <MasteryBadge state={row.mastery} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Surface>
      </section>

      {/* Strong Concepts vs Concepts Requiring Improvement */}
      <section
        aria-label="Strong concepts and concepts requiring improvement"
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
      >
        {/* Strong Concepts */}
        <Surface className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
            <SectionHeader
              eyebrow="Verified Strengths"
              title="Strong Concepts"
              description="Calibrated high mastery (≥ 80% accuracy with ≥ 3 observations)."
            />
            <Badge tone="success" className="tabular">
              {strongConcepts.length}
            </Badge>
          </div>

          {strongConcepts.length === 0 ? (
            <div className="p-6 text-[13px] text-fg-2">
              No tested concepts met both the ≥ 80% accuracy and ≥ {MIN_OBSERVATIONS} observations
              threshold yet. Complete another short drill to lock in high-confidence mastery.
            </div>
          ) : (
            <ul className="divide-y divide-line-subtle">
              {strongConcepts.map((row) => (
                <li
                  key={row.conceptId}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-fg">{row.conceptName}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-fg-3 tabular">
                      {row.correct}/{row.total} in this quiz · {row.cumulativeObservations} total obs ·{" "}
                      {formatPageRange(row.minPage, row.maxPage)}
                    </p>
                  </div>
                  <Badge tone="success" className="shrink-0 tabular">
                    <CheckCircle2 className="size-3" aria-hidden />
                    {row.sessionAccuracy}%
                  </Badge>
                </li>
              ))}
            </ul>
          )}

          {unknownConcepts.length > 0 && (
            <div className="mt-auto border-t border-line-subtle bg-canvas/55 px-5 py-3.5 text-xs text-fg-2 sm:px-6">
              <p className="font-medium text-fg">
                Pending calibration ({unknownConcepts.length})
              </p>
              <p className="mt-0.5">
                {unknownConcepts.map((c) => c.conceptName).join(", ")} — fewer than{" "}
                {MIN_OBSERVATIONS} total observations, so kept as{" "}
                <span className="font-medium text-fg">Unknown</span> rather than assuming mastery.
              </p>
            </div>
          )}
        </Surface>

        {/* Concepts Requiring Improvement */}
        <Surface className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
            <SectionHeader
              eyebrow="Priority Focus"
              title="Concepts Requiring Improvement"
              description="Missed items or developing/low mastery concepts with direct page citations."
            />
            <Badge tone={improvementConcepts.length > 0 ? "warning" : "neutral"} className="tabular">
              {improvementConcepts.length}
            </Badge>
          </div>

          {improvementConcepts.length === 0 ? (
            <div className="p-6 text-[13px] text-fg-2">
              None of the calibrated concepts in this assessment fell below 80%. Consider stepping
              up to <span className="font-medium text-fg">Research / Hard</span> difficulty in your
              next session.
            </div>
          ) : (
            <ul className="divide-y divide-line-subtle">
              {improvementConcepts.map((row) => {
                const queued = hydrated && studyPlanQueue.includes(row.conceptId);
                const pageText = formatPageRange(row.minPage, row.maxPage);
                const reviewHref = `/workspace/${encodeURIComponent(row.workspaceId)}?page=${row.minPage}`;

                return (
                  <li key={row.conceptId} className="space-y-3 px-5 py-4 sm:px-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <AlertCircle className="size-4 shrink-0 text-warning" aria-hidden />
                          <p className="text-sm font-semibold text-fg">{row.conceptName}</p>
                        </div>
                        <p className="mt-1 font-mono text-[11px] text-fg-2 tabular">
                          {row.correct}/{row.total} correct ({row.sessionAccuracy}%) ·{" "}
                          {row.cumulativeObservations} total obs · {row.sections[0] ? `§${row.sections[0]}` : pageText}
                        </p>
                      </div>
                      <MasteryBadge state={row.mastery} className="shrink-0" />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="secondary" size="xs" asChild>
                        <Link href={reviewHref}>
                          <BookOpen className="size-3" aria-hidden />
                          Review {pageText}
                        </Link>
                      </Button>

                      <Button
                        variant={queued ? "ghost" : "secondary"}
                        size="xs"
                        onClick={() => handleToggleStudyPlan(row.conceptId, row.conceptName)}
                        className={cn(
                          queued && "border border-gold-line bg-gold-tint text-gold-ink hover:bg-gold-tint",
                        )}
                      >
                        {queued ? (
                          <>
                            <Check className="size-3" aria-hidden />
                            Added to Study Plan
                          </>
                        ) : (
                          <>
                            <CalendarPlus className="size-3" aria-hidden />
                            Add to Study Plan
                          </>
                        )}
                      </Button>

                      <Link
                        href="/study-plan"
                        className="ml-auto text-xs font-medium text-fg-2 underline decoration-line underline-offset-4 hover:text-fg hover:decoration-gold"
                      >
                        Open Study Plan →
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>
      </section>

      {/* Explanation of Errors & Question Review */}
      <QuizQuestionReview key={attempt.id} attempt={attempt} />

      {/* Recommended Next Activities */}
      <section aria-label="Recommended next activities" className="space-y-4">
        <SectionHeader
          eyebrow="Next Steps"
          title="Recommended Next Activities"
          description="Close the retrieval loop by reviewing cited passages, scheduling spaced practice, or launching a focused drill."
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Link
            href={focusWorkspaceHref}
            className="group flex flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-xs transition-all hover:border-gold-line hover:bg-gold-tint/30"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex size-9 items-center justify-center rounded-lg border border-line bg-canvas text-fg">
                  <BookOpen className="size-4" aria-hidden />
                </span>
                <span className="font-mono text-[11px] text-fg-3">
                  {formatPageRange(primaryFocus?.minPage ?? focusPage, primaryFocus?.maxPage ?? focusPage)}
                </span>
              </div>
              <h3 className="mt-4 text-[15px] font-semibold text-fg">
                Re-read Grounded Source Passages
              </h3>
              <p className="mt-1 text-[13px] leading-5 text-fg-2">
                Open {attempt.quiz.courseCode} in the AI Study Workspace directly at{" "}
                {primaryFocus?.conceptName ?? "the cited section"} and ask for a step-by-step derivation.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-fg group-hover:text-gold-ink">
              Open Study Workspace
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>

          <Link
            href="/study-plan"
            className="group flex flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-xs transition-all hover:border-gold-line hover:bg-gold-tint/30"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex size-9 items-center justify-center rounded-lg border border-line bg-canvas text-fg">
                  <Compass className="size-4" aria-hidden />
                </span>
                <span className="font-mono text-[11px] text-fg-3">
                  {hydrated && studyPlanQueue.length > 0
                    ? `${studyPlanQueue.length} queued`
                    : "Adaptive plan"}
                </span>
              </div>
              <h3 className="mt-4 text-[15px] font-semibold text-fg">
                Update Weekly Study Plan
              </h3>
              <p className="mt-1 text-[13px] leading-5 text-fg-2">
                Schedule spaced retrieval blocks for developing concepts and review your prioritized exam recommendations.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-fg group-hover:text-gold-ink">
              Go to Study Plan
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>

          <Link
            href={
              primaryFocus
                ? `/quizzes?course=${encodeURIComponent(
                    attempt.quiz.courseId,
                  )}&concept=${encodeURIComponent(primaryFocus.conceptId)}&count=5`
                : "/quizzes"
            }
            className="group flex flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-xs transition-all hover:border-gold-line hover:bg-gold-tint/30"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex size-9 items-center justify-center rounded-lg border border-gold-line bg-gold-tint text-gold-ink">
                  <Sparkles className="size-4" aria-hidden />
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-fg-3">
                  <Layers className="size-3" aria-hidden />5 Qs
                </span>
              </div>
              <h3 className="mt-4 text-[15px] font-semibold text-fg">
                Launch Targeted Follow-Up Drill
              </h3>
              <p className="mt-1 text-[13px] leading-5 text-fg-2">
                Configure a focused 5-question retrieval drill targeting{" "}
                {primaryFocus?.conceptName ?? "your priority concepts"} in the Quiz Center.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-fg group-hover:text-gold-ink">
              Configure in Quiz Center
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
