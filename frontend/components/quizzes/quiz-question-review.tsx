"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Flag,
  HelpCircle,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeader, Surface } from "@/components/ui/surface";
import type { CompletedQuizAttempt } from "@/features/quizzes/quiz-types";
import { cn } from "@/lib/utils";

type ReviewFilter = "incorrect" | "all" | "flagged";

export function QuizQuestionReview({ attempt }: { attempt: CompletedQuizAttempt }) {
  const incorrectIds = useMemo(
    () =>
      attempt.quiz.questions
        .filter((q) => attempt.answers[q.id] !== q.correctId)
        .map((q) => q.id),
    [attempt],
  );

  const [filter, setFilter] = useState<ReviewFilter>(
    incorrectIds.length > 0 ? "incorrect" : "all",
  );

  // Auto-expand missed questions initially so the student immediately sees error explanations
  const [expandedIds, setExpandedIds] = useState<string[]>(() =>
    incorrectIds.length > 0 ? incorrectIds : attempt.quiz.questions.slice(0, 1).map((q) => q.id),
  );

  const filteredQuestions = useMemo(() => {
    return attempt.quiz.questions
      .map((q, index) => ({ q, index }))
      .filter(({ q }) => {
        if (filter === "incorrect") return attempt.answers[q.id] !== q.correctId;
        if (filter === "flagged") return attempt.flaggedIds.includes(q.id);
        return true;
      });
  }, [attempt, filter]);

  function toggleExpanded(id: string) {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const allVisibleExpanded =
    filteredQuestions.length > 0 &&
    filteredQuestions.every(({ q }) => expandedIds.includes(q.id));

  function toggleExpandAll() {
    if (allVisibleExpanded) {
      setExpandedIds([]);
    } else {
      setExpandedIds(filteredQuestions.map(({ q }) => q.id));
    }
  }

  return (
    <section aria-label="Explanation of errors and question review" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeader
          eyebrow="Error Analysis"
          title="Explanation of Errors & Question Review"
          description="Compare your responses against the grounded answer key and jump straight to the exact lecture passage."
        />

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Filter reviewed questions"
            className="inline-flex rounded-lg border border-line bg-surface-2 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === "incorrect"}
              onClick={() => setFilter("incorrect")}
              className={cn(
                "h-7 rounded-md px-2.5 text-xs font-medium transition-all",
                filter === "incorrect"
                  ? "bg-surface text-fg shadow-xs ring-1 ring-line"
                  : "text-fg-2 hover:text-fg",
              )}
            >
              Incorrect only{" "}
              <span className="ml-1 font-mono text-[11px] tabular text-fg-3">
                {incorrectIds.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={filter === "all"}
              onClick={() => setFilter("all")}
              className={cn(
                "h-7 rounded-md px-2.5 text-xs font-medium transition-all",
                filter === "all"
                  ? "bg-surface text-fg shadow-xs ring-1 ring-line"
                  : "text-fg-2 hover:text-fg",
              )}
            >
              All questions{" "}
              <span className="ml-1 font-mono text-[11px] tabular text-fg-3">
                {attempt.totalCount}
              </span>
            </button>

            {attempt.flaggedIds.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={filter === "flagged"}
                onClick={() => setFilter("flagged")}
                className={cn(
                  "h-7 rounded-md px-2.5 text-xs font-medium transition-all",
                  filter === "flagged"
                    ? "bg-surface text-fg shadow-xs ring-1 ring-line"
                    : "text-fg-2 hover:text-fg",
                )}
              >
                Flagged{" "}
                <span className="ml-1 font-mono text-[11px] tabular text-fg-3">
                  {attempt.flaggedIds.length}
                </span>
              </button>
            )}
          </div>

          {filteredQuestions.length > 1 && (
            <Button variant="ghost" size="xs" onClick={toggleExpandAll}>
              {allVisibleExpanded ? "Collapse all" : "Expand all"}
            </Button>
          )}
        </div>
      </div>

      {filteredQuestions.length === 0 ? (
        <Surface className="p-8 text-center">
          <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-success-bg text-success">
            <CheckCircle2 className="size-5" aria-hidden />
          </div>
          <p className="text-sm font-semibold text-fg">Zero errors in this assessment</p>
          <p className="mt-1 text-xs text-fg-2">
            Switch to &ldquo;All questions&rdquo; to review every grounded explanation and source citation.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setFilter("all")}
            className="mt-4"
          >
            Show all {attempt.totalCount} questions
          </Button>
        </Surface>
      ) : (
        <Surface className="divide-y divide-line overflow-hidden">
          {filteredQuestions.map(({ q, index }) => {
            const selectedId = attempt.answers[q.id];
            const isCorrect = selectedId === q.correctId;
            const isUnanswered = !selectedId;
            const isFlagged = attempt.flaggedIds.includes(q.id);
            const isOpen = expandedIds.includes(q.id);

            const yourOption = q.options.find((o) => o.id === selectedId);
            const correctOption = q.options.find((o) => o.id === q.correctId);
            const workspaceHref = `/workspace/${encodeURIComponent(
              q.workspaceId || attempt.quiz.workspaceId,
            )}?page=${q.source.page}`;

            return (
              <div key={q.id} className="bg-surface">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleExpanded(q.id)}
                  className="flex w-full items-start gap-3.5 px-4 py-4 text-left transition-colors hover:bg-canvas/55 sm:px-6"
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
                      isCorrect
                        ? "bg-success-bg text-success"
                        : isUnanswered
                          ? "bg-warning-bg text-warning-ink"
                          : "bg-danger-bg text-danger-ink",
                    )}
                    aria-hidden
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="size-4" />
                    ) : isUnanswered ? (
                      <HelpCircle className="size-4" />
                    ) : (
                      <XCircle className="size-4" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-fg-2 tabular">
                        Q{index + 1}
                      </span>
                      <Badge
                        tone={isCorrect ? "success" : isUnanswered ? "warning" : "danger"}
                      >
                        {isCorrect ? "Correct" : isUnanswered ? "Unanswered" : "Incorrect"}
                      </Badge>
                      <Badge tone="neutral">{q.concept}</Badge>
                      {isFlagged && (
                        <Badge tone="gold" className="gap-1">
                          <Flag className="size-2.5 fill-current" aria-hidden />
                          Flagged
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-medium leading-6 text-fg">
                      {q.prompt}
                    </p>
                  </div>

                  <ChevronDown
                    className={cn(
                      "mt-1 size-4 shrink-0 text-fg-3 transition-transform duration-200",
                      isOpen && "rotate-180 text-fg",
                    )}
                    aria-hidden
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.25, 1, 0.5, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-4 border-t border-line-subtle bg-canvas/45 px-4 py-4 sm:px-6 sm:pl-16">
                        {/* Side-by-side answer comparison */}
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div
                            className={cn(
                              "rounded-lg border p-3.5",
                              isCorrect
                                ? "border-[#cfe6de] bg-success-bg/65"
                                : isUnanswered
                                  ? "border-[#f1dfb6] bg-warning-bg/60"
                                  : "border-[#f0d3cf] bg-danger-bg/65",
                            )}
                          >
                            <p
                              className={cn(
                                "font-mono text-[11px] font-semibold uppercase tracking-wider",
                                isCorrect
                                  ? "text-success"
                                  : isUnanswered
                                    ? "text-warning-ink"
                                    : "text-danger-ink",
                              )}
                            >
                              Your Answer
                            </p>
                            {yourOption ? (
                              <p className="mt-1.5 text-[13px] leading-5 text-fg">
                                <span className="mr-1.5 inline-flex size-5 items-center justify-center rounded border border-current/25 bg-surface/70 font-mono text-[11px] font-semibold">
                                  {yourOption.id}
                                </span>
                                {yourOption.text}
                              </p>
                            ) : (
                              <p className="mt-1.5 text-[13px] italic text-fg-2">
                                No answer recorded before submission.
                              </p>
                            )}
                          </div>

                          <div className="rounded-lg border border-[#cfe6de] bg-success-bg/55 p-3.5">
                            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-success">
                              Correct Answer
                            </p>
                            {correctOption && (
                              <p className="mt-1.5 text-[13px] leading-5 text-fg">
                                <span className="mr-1.5 inline-flex size-5 items-center justify-center rounded border border-success/30 bg-surface font-mono text-[11px] font-semibold text-success">
                                  {correctOption.id}
                                </span>
                                {correctOption.text}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Grounded explanation */}
                        <div className="rounded-lg border border-line bg-surface p-4">
                          <p className="eyebrow mb-1">Explanation</p>
                          <p className="text-[13px] leading-6 text-fg-2">{q.explanation}</p>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
                            <Link
                              href={workspaceHref}
                              className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-fg underline decoration-gold-line underline-offset-4 transition-colors hover:text-gold-ink hover:decoration-gold"
                            >
                              <BookOpen className="size-3.5 text-gold-ink" aria-hidden />
                              Source: Page {q.source.page} · §{q.source.section}
                              <ExternalLink className="size-3 text-fg-3" aria-hidden />
                            </Link>

                            <Link
                              href={`/quizzes?course=${encodeURIComponent(
                                q.courseId,
                              )}&concept=${encodeURIComponent(q.conceptId)}`}
                              className="text-xs font-medium text-fg-2 transition-colors hover:text-fg"
                            >
                              Drill this concept →
                            </Link>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </Surface>
      )}
    </section>
  );
}
