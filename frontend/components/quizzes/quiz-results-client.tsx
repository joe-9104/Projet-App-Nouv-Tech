"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  History,
  Sparkles,
  TrendingUp,
  Trophy,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionHeader, Surface } from "@/components/ui/surface";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Enter } from "@/components/motion";
import { quizzesApi } from "@/features/quizzes/quizzes.api";
import { analyticsApi, type BackendLearningObservation } from "@/features/analytics/analytics.api";
import { cn, formatDate } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

function useAnimatedNumber(target: number, durationMs = 750) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? target : 0);

  useEffect(() => {
    if (reduced) {
      setValue(target);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs, reduced]);

  return value;
}

interface PerformanceTier {
  label: string;
  message: string;
  tone: "perfect" | "excellent" | "keep-learning" | "supportive";
  accentRing: string;
  badgeTone: "gold" | "success" | "neutral";
}

function getPerformanceTier(scorePct: number): PerformanceTier {
  if (scorePct === 100) {
    return {
      label: "Perfect Score",
      message: "Outstanding! You've mastered this topic.",
      tone: "perfect",
      accentRing: "#27866B",
      badgeTone: "gold",
    };
  }
  if (scorePct >= 80) {
    return {
      label: "Excellent",
      message: "Excellent work! You're making great progress.",
      tone: "excellent",
      accentRing: "#27866B",
      badgeTone: "success",
    };
  }
  if (scorePct >= 50) {
    return {
      label: "Keep Learning",
      message: "Good effort! Let's strengthen a few concepts.",
      tone: "keep-learning",
      accentRing: "#F5B91B",
      badgeTone: "gold",
    };
  }
  return {
    label: "Building Foundations",
    message: "Every attempt helps you improve. Let's review the concepts together.",
    tone: "supportive",
    accentRing: "#D49A37",
    badgeTone: "neutral",
  };
}

const CELEBRATION_PARTICLES = [
  { x: -110, y: -58, r: 5, color: "#F5B91B", delay: 0.05 },
  { x: -82, y: -76, r: 4, color: "#27866B", delay: 0.1 },
  { x: -54, y: -64, r: 4.5, color: "#D9A441", delay: 0.08 },
  { x: -24, y: -82, r: 3.5, color: "#F5B91B", delay: 0.12 },
  { x: 18, y: -80, r: 4.5, color: "#27866B", delay: 0.06 },
  { x: 52, y: -68, r: 5, color: "#F5B91B", delay: 0.11 },
  { x: 86, y: -74, r: 4, color: "#D9A441", delay: 0.09 },
  { x: 114, y: -52, r: 4.5, color: "#27866B", delay: 0.07 },
  { x: -96, y: 26, r: 3.5, color: "#D9A441", delay: 0.14 },
  { x: 98, y: 24, r: 4, color: "#F5B91B", delay: 0.15 },
  { x: -66, y: -32, r: 3, color: "#27866B", delay: 0.13 },
  { x: 68, y: -28, r: 3.5, color: "#D9A441", delay: 0.12 },
];

function SubtleCelebrationBurst() {
  const reduced = useReducedMotion();
  if (reduced) return null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="relative mx-auto mt-16 size-1">
        {CELEBRATION_PARTICLES.map((p, idx) => (
          <motion.span
            key={idx}
            initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
            animate={{
              x: p.x,
              y: [0, p.y, p.y + 18],
              scale: [0, 1, 0.75],
              opacity: [0, 0.9, 0],
            }}
            transition={{
              duration: 1.25,
              delay: p.delay,
              ease: EASE,
            }}
            style={{
              width: p.r * 2,
              height: p.r * 2,
              backgroundColor: p.color,
            }}
            className="absolute block rounded-full"
          />
        ))}
      </div>
    </div>
  );
}

export function QuizResultsClient({
  initialAttemptId,
}: {
  initialAttemptId?: string;
}) {
  const reduced = useReducedMotion();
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

  const attempt = detailQuery.data ?? null;
  const scorePct = attempt ? Math.round(attempt.score) : 0;
  const animatedScore = useAnimatedNumber(scorePct, 820);
  const animatedCorrect = useAnimatedNumber(attempt?.correct_count ?? 0, 680);

  // Only display XP if the backend genuinely returns an xp_earned field (never fabricate XP)
  const backendXp =
    attempt && "xp_earned" in attempt && typeof (attempt as { xp_earned?: unknown }).xp_earned === "number"
      ? (attempt as { xp_earned: number }).xp_earned
      : null;
  const animatedXp = useAnimatedNumber(backendXp ?? 0, 760);

  if (historyQuery.isLoading || (targetAttemptId && detailQuery.isLoading)) {
    return (
      <div className="mx-auto w-full max-w-[1040px] space-y-6 px-4 py-8 sm:px-8">
        <Skeleton className="h-44 w-full rounded-xl" />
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

  const tier = getPerformanceTier(scorePct);
  const incorrectCount = Math.max(0, attempt.total_questions - attempt.correct_count);
  const showCelebration = scorePct >= 95;
  const TierIcon =
    tier.tone === "perfect"
      ? Trophy
      : tier.tone === "excellent"
        ? Award
        : tier.tone === "keep-learning"
          ? TrendingUp
          : Compass;

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;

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

      {/* Animated Executive Score Hero */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: EASE }}
      >
        <Surface className="relative overflow-hidden p-6 sm:p-7">
          {showCelebration && <SubtleCelebrationBurst />}

          <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
              {/* Animated circular score gauge */}
              <div className="relative flex size-28 shrink-0 items-center justify-center">
                <svg viewBox="0 0 108 108" className="size-28 -rotate-90" aria-hidden="true">
                  <circle
                    cx="54"
                    cy="54"
                    r={ringRadius}
                    fill="none"
                    stroke="#EEEEEC"
                    strokeWidth="7"
                  />
                  <motion.circle
                    cx="54"
                    cy="54"
                    r={ringRadius}
                    fill="none"
                    stroke={tier.accentRing}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    initial={{ strokeDashoffset: ringCircumference }}
                    animate={{
                      strokeDashoffset: ringCircumference * (1 - scorePct / 100),
                    }}
                    transition={reduced ? { duration: 0 } : { duration: 0.9, ease: EASE }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-semibold tabular text-fg">
                    {animatedScore}%
                  </span>
                  <span className="font-mono text-[11px] tabular text-fg-3">
                    {animatedCorrect}/{attempt.total_questions}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <Badge tone={tier.badgeTone} className="gap-1">
                    <TierIcon className="size-3.5" aria-hidden />
                    {tier.label}
                  </Badge>
                  {backendXp !== null && (
                    <Badge tone="gold" className="font-mono tabular">
                      +{animatedXp} XP
                    </Badge>
                  )}
                </div>
                <h2 className="text-xl font-semibold tracking-[-0.02em] text-fg sm:text-[22px]">
                  {tier.message}
                </h2>
                <p className="max-w-lg text-sm text-fg-2">
                  You answered <strong className="font-semibold text-fg">{attempt.correct_count}</strong> of{" "}
                  <strong className="font-semibold text-fg">{attempt.total_questions}</strong> questions correctly.
                  {incorrectCount > 0
                    ? ` Review the ${incorrectCount} ${incorrectCount === 1 ? "item" : "items"} below to lock in the concepts.`
                    : " Every concept in this evaluation was verified cleanly."}
                </p>
              </div>
            </div>
          </div>

          {/* Animated completion accuracy bar */}
          <div className="mt-6 space-y-1.5 border-t border-line-subtle pt-4">
            <div className="flex items-center justify-between text-xs text-fg-2">
              <span>Evaluation accuracy</span>
              <span className="font-mono font-medium tabular text-fg">
                {attempt.correct_count} correct · {incorrectCount} to review
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: tier.accentRing }}
                initial={{ width: "0%" }}
                animate={{ width: `${Math.max(2, scorePct)}%` }}
                transition={reduced ? { duration: 0 } : { duration: 0.85, ease: EASE }}
              />
            </div>
          </div>
        </Surface>
      </motion.div>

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
              <motion.div
                key={item.question_id}
                initial={reduced ? undefined : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(idx * 0.04, 0.28), ease: EASE }}
                className="rounded-xl border border-line bg-canvas/50 p-4"
              >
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
                        className={cn(
                          "flex items-center justify-between rounded-lg border px-3 py-2 text-xs",
                          isCorrect
                            ? "border-[#b5dccf] bg-success-bg/70 text-fg"
                            : isSelected
                              ? "border-[#e6bab5] bg-danger-bg/70 text-fg"
                              : "border-line-subtle bg-surface text-fg-2",
                        )}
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
              </motion.div>
            );
          })}
        </div>
      </Surface>
    </div>
  );
}
