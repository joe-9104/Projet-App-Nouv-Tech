"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  History,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionHeader, Surface } from "@/components/ui/surface";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Enter } from "@/components/motion";
import { quizzesApi } from "@/features/quizzes/quizzes.api";
import { analyticsApi, type BackendLearningObservation } from "@/features/analytics/analytics.api";
import { formatDate } from "@/lib/utils";

export function QuizResultsClient({
  initialAttemptId,
}: {
  initialAttemptId?: string;
}) {
  const historyQuery = useQuery({
    queryKey: ["quizzes", "history"],
    queryFn: quizzesApi.history,
    staleTime: 15_000,
    retry: false,
  });

  const targetAttemptId =
    initialAttemptId || (Array.isArray(historyQuery.data) ? historyQuery.data[0]?.attempt_id : undefined);

  const detailQuery = useQuery({
    queryKey: ["quizzes", "attempt", targetAttemptId],
    queryFn: () => quizzesApi.attemptDetail(targetAttemptId!),
    enabled: Boolean(targetAttemptId),
    staleTime: 30_000,
    retry: false,
  });

  const obsQuery = useQuery({
    queryKey: ["learning", "observations", "attempt", targetAttemptId],
    queryFn: () => analyticsApi.observations({ attempt_id: targetAttemptId! }),
    enabled: Boolean(targetAttemptId),
    staleTime: 20_000,
    retry: false,
  });

  const obsByQuestion = new Map<number, BackendLearningObservation[]>();
  for (const obs of obsQuery.data?.observations ?? []) {
    const list = obsByQuestion.get(obs.question_id) ?? [];
    list.push(obs);
    obsByQuestion.set(obs.question_id, list);
  }

  if (historyQuery.isLoading || (targetAttemptId && detailQuery.isLoading)) {
    return (
      <div className="mx-auto w-full max-w-[1040px] space-y-6 px-4 py-8 sm:px-8">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (historyQuery.isError || detailQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-[1040px] px-4 py-8 sm:px-8">
        <ErrorState
          title="Could not load evaluation results"
          description="Verify the Django backend is running and retry."
          onRetry={() => {
            void historyQuery.refetch();
            if (targetAttemptId) void detailQuery.refetch();
          }}
        />
      </div>
    );
  }

  const attempt = detailQuery.data ?? null;

  if (!attempt) {
    return (
      <div className="mx-auto w-full max-w-[1040px] space-y-6 px-4 py-8 sm:px-8">
        <PageHeader
          eyebrow="System B · Evaluation Results"
          title="Quiz Results"
          description="Review detailed corrections and concept-level breakdowns after completing a quiz."
        />
        <Surface className="p-6">
          <EmptyState
            icon={Sparkles}
            title="No completed quiz results yet"
            description="Complete a quiz generated from your course PDFs to see your graded score, explanations, and page citations here."
            action={
              <Button asChild variant="gold" size="sm">
                <Link href="/quizzes">
                  <Sparkles />
                  Go to Quiz Center
                </Link>
              </Button>
            }
          />
        </Surface>
      </div>
    );
  }

  const scorePct = Math.round(attempt.score);
  const incorrectCount = Math.max(0, attempt.total_questions - attempt.correct_count);

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-7 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow="System B · Graded Evaluation"
          title={attempt.title || "Quiz Results"}
          description={
            attempt.completed_at
              ? `Completed on ${formatDate(attempt.completed_at)} · Attempt #${attempt.attempt_number}`
              : `Attempt #${attempt.attempt_number}`
          }
          actions={
            <>
              <Button asChild variant="secondary">
                <Link href="/quizzes/history">
                  <History />
                  All History
                </Link>
              </Button>
              <Button asChild variant="gold">
                <Link href="/quizzes">
                  <Sparkles />
                  New Quiz
                </Link>
              </Button>
            </>
          }
        />
      </Enter>

      {/* Score Summary Ribbon */}
      <Surface className="overflow-hidden">
        <div className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <p className="text-xs font-medium text-fg-2">Overall Score</p>
            <p className="mt-1.5 font-mono text-3xl font-semibold tabular text-fg">{scorePct}%</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-fg-2">Correct Answers</p>
            <p className="mt-1.5 font-mono text-3xl font-semibold tabular text-success">
              {attempt.correct_count} / {attempt.total_questions}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-fg-2">To Review</p>
            <p className="mt-1.5 font-mono text-3xl font-semibold tabular text-danger-ink">
              {incorrectCount}
            </p>
          </div>
        </div>
      </Surface>

      {/* Detailed Question-by-Question Corrections */}
      <Surface className="p-6">
        <SectionHeader
          title="Detailed Corrections"
          description="Server-graded answers with explanations and source references."
        />

        <div className="mt-5 space-y-4">
          {attempt.results.map((item, idx) => {
            const selectedSet = new Set(item.selected_choice_ids);
            const correctSet = new Set(item.correct_choice_ids);
            return (
              <div key={item.question_id} className="rounded-xl border border-line bg-canvas/50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-fg-3">Q{idx + 1}</span>
                    <Badge tone="neutral">{item.concept}</Badge>
                    {item.source?.page && (
                      <Badge tone="gold">Page {item.source.page}</Badge>
                    )}
                  </div>
                  {item.is_correct ? (
                    <Badge tone="success">
                      <CheckCircle2 className="mr-1 size-3" />
                      Correct
                    </Badge>
                  ) : (
                    <Badge tone="danger">
                      <XCircle className="mr-1 size-3" />
                      Incorrect
                    </Badge>
                  )}
                </div>

                <p className="mt-2.5 text-sm font-medium text-fg">{item.prompt}</p>

                <div className="mt-3 space-y-1.5">
                  {item.options.map((opt) => {
                    const isSelected = selectedSet.has(opt.id);
                    const isCorrect = correctSet.has(opt.id);
                    return (
                      <div
                        key={opt.id}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                          isCorrect
                            ? "border-success/40 bg-success/10 text-fg"
                            : isSelected
                              ? "border-danger/40 bg-danger/10 text-fg"
                              : "border-line-subtle bg-surface text-fg-2"
                        }`}
                      >
                        <span>{opt.text}</span>
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          {isSelected && <span>Your answer</span>}
                          {isCorrect && <span className="font-semibold text-success">Expected</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {item.explanation && (
                  <p className="mt-3 rounded-lg border border-line-subtle bg-surface px-3 py-2 text-xs leading-5 text-fg-2">
                    <strong className="font-semibold text-fg">Explanation: </strong>
                    {item.explanation}
                  </p>
                )}

                {(() => {
                  const qObs = obsByQuestion.get(item.question_id) ?? [];
                  if (obsQuery.isLoading) return null;
                  if (obsQuery.isError) {
                    return (
                      <p className="mt-2 text-[11px] text-fg-3">
                        System B graded · System C observation status unavailable.
                      </p>
                    );
                  }
                  if (qObs.length === 0) {
                    return (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-fg-3">
                        <Badge tone="neutral">Graded by B</Badge>
                        <span>Not recorded in System C (no linked concept in catalog)</span>
                      </div>
                    );
                  }
                  const usableObs = qObs.filter((o) => o.used_in_mastery);
                  return (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                      <Badge tone="neutral">Graded by B</Badge>
                      <Badge tone="info">Recorded by C ({qObs.map((o) => o.concept_code).join(", ")})</Badge>
                      {usableObs.length > 0 ? (
                        <Badge tone="success">
                          Used for mastery ({usableObs.map((o) => o.mapping_confidence).join(", ")})
                        </Badge>
                      ) : (
                        <Badge tone="warning">
                          Excluded from mastery ({qObs[0].exclusion_reason === "invalid_observation" ? "invalid" : "low confidence"})
                        </Badge>
                      )}
                    </div>
                  );
                })()}

                {attempt.document_id && item.source?.page && (
                  <div className="mt-2.5">
                    <Button asChild variant="ghost" size="xs">
                      <Link href={`/workspace/${attempt.document_id}?page=${item.source.page}`}>
                        <BookOpen className="size-3.5" />
                        Review page {item.source.page} in Workspace
                        <ArrowRight className="size-3" />
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Surface>
    </div>
  );
}
