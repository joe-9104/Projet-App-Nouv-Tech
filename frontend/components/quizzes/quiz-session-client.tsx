"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flag,
  History,
  Send,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Kbd, Surface } from "@/components/ui/surface";
import { Progress, Switch } from "@/components/ui/controls";
import { EmptyState, Skeleton } from "@/components/ui/states";
import { PreviewBadge } from "@/components/preview";
import { buildCalibratedQuiz } from "@/features/quizzes/course-materials";
import { quizzesApi } from "@/features/quizzes/quizzes.api";
import {
  clearActiveSession,
  createActiveSession,
  finalizeSessionToAttempt,
  formatClockTimer,
  loadActiveSession,
  saveActiveSession,
} from "@/features/quizzes/quiz-store";
import {
  DIFFICULTY_META,
  QUESTION_TYPE_META,
  type ActiveQuizSession,
} from "@/features/quizzes/quiz-types";
import { cn } from "@/lib/utils";
import { QuizExitDialog, QuizSubmitDialog } from "./quiz-session-dialogs";

const OPTION_KEYS = ["A", "B", "C", "D"] as const;
const EASE = [0.25, 1, 0.5, 1] as const;
const emptySubscribe = () => () => {};

export function QuizSessionClient() {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [session, setSession] = useState<ActiveQuizSession | null>(() => loadActiveSession());
  const [direction, setDirection] = useState<1 | -1>(1);
  const [exitOpen, setExitOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasSession = Boolean(session);
  const isTimeUp = Boolean(session && session.remainingSeconds <= 0);
  const effectiveSubmitOpen = submitOpen || isTimeUp;

  // Persist changes to sessionStorage
  useEffect(() => {
    if (!hydrated || !session) return;
    saveActiveSession(session);
  }, [hydrated, session]);

  // Countdown timer (1s tick, paused while submit dialog is open or submitting)
  useEffect(() => {
    if (!hydrated || !hasSession || isTimeUp || submitOpen || isSubmitting) return;

    const timer = window.setInterval(() => {
      setSession((prev) => {
        if (!prev || prev.remainingSeconds <= 0) return prev;
        return { ...prev, remainingSeconds: Math.max(0, prev.remainingSeconds - 1) };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [hydrated, hasSession, isTimeUp, submitOpen, isSubmitting]);

  const questions = useMemo(() => session?.quiz.questions ?? [], [session]);
  const totalCount = questions.length;
  const currentIndex = Math.min(
    Math.max(0, session?.currentIndex ?? 0),
    Math.max(0, totalCount - 1),
  );
  const currentQuestion = questions[currentIndex] ?? null;

  const answeredCount = useMemo(() => {
    if (!session) return 0;
    return questions.filter((q) => Boolean(session.answers[q.id])).length;
  }, [session, questions]);

  const unansweredCount = Math.max(0, totalCount - answeredCount);
  const flaggedCount = session?.flaggedIds.length ?? 0;

  const navigateTo = useCallback((nextIdx: number) => {
    setSession((prev) => {
      if (!prev) return prev;
      const clamped = Math.min(Math.max(0, nextIdx), prev.quiz.questions.length - 1);
      if (clamped === prev.currentIndex) return prev;
      setDirection(clamped > prev.currentIndex ? 1 : -1);
      return { ...prev, currentIndex: clamped };
    });
  }, []);

  const navigateByDelta = useCallback((delta: -1 | 1) => {
    setSession((prev) => {
      if (!prev) return prev;
      const clamped = Math.min(
        Math.max(0, prev.currentIndex + delta),
        prev.quiz.questions.length - 1,
      );
      if (clamped === prev.currentIndex) return prev;
      setDirection(delta);
      return { ...prev, currentIndex: clamped };
    });
  }, []);

  const selectOption = useCallback((optionId: string) => {
    setSession((prev) => {
      if (!prev) return prev;
      const q = prev.quiz.questions[prev.currentIndex];
      if (!q) return prev;
      // If instant check already locked feedback for this question, allow changing only if unchecked
      if (prev.checkedQuestions[q.id]) return prev;
      return {
        ...prev,
        answers: {
          ...prev.answers,
          [q.id]: optionId,
        },
        // Quiz de démonstration : correction immédiate locale.
        // Quiz généré par le backend : la vérification est faite par l'effet serveur ci-dessous.
        checkedQuestions:
          prev.instantCheckEnabled && prev.quiz.isPreviewData
            ? { ...prev.checkedQuestions, [q.id]: true }
            : prev.checkedQuestions,
      };
    });
  }, []);

  const toggleFlag = useCallback(() => {
    setSession((prev) => {
      if (!prev) return prev;
      const q = prev.quiz.questions[prev.currentIndex];
      if (!q) return prev;
      const exists = prev.flaggedIds.includes(q.id);
      const flaggedIds = exists
        ? prev.flaggedIds.filter((id) => id !== q.id)
        : [...prev.flaggedIds, q.id];
      return { ...prev, flaggedIds };
    });
  }, []);

  const toggleInstantCheck = useCallback((enabled: boolean) => {
    setSession((prev) => {
      if (!prev) return prev;
      return { ...prev, instantCheckEnabled: enabled };
    });
  }, []);

  // Keyboard shortcuts: A-D / 1-4 select, ArrowLeft / ArrowRight navigate, F flag
  useEffect(() => {
    if (!hydrated || !hasSession || exitOpen || effectiveSubmitOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toUpperCase();
      if (key === "A" || key === "1") {
        e.preventDefault();
        selectOption("A");
      } else if (key === "B" || key === "2") {
        e.preventDefault();
        selectOption("B");
      } else if (key === "C" || key === "3") {
        e.preventDefault();
        selectOption("C");
      } else if (key === "D" || key === "4") {
        e.preventDefault();
        selectOption("D");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        navigateByDelta(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        navigateByDelta(1);
      } else if (key === "F") {
        e.preventDefault();
        toggleFlag();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hydrated, hasSession, exitOpen, effectiveSubmitOpen, selectOption, navigateByDelta, toggleFlag]);

  async function handleConfirmSubmit() {
    if (!session) return;
    setIsSubmitting(true);

    let toFinalize = session;
    if (!session.quiz.isPreviewData) {
      try {
        const elapsed = Math.max(
          1,
          session.quiz.timeLimitSeconds - Math.max(0, session.remainingSeconds),
        );
        const res = await quizzesApi.submit(
          session.quiz,
          session.answers,
          session.flaggedIds,
          elapsed,
        );
        toFinalize = {
          ...session,
          quiz: {
            ...session.quiz,
            questions: session.quiz.questions.map((q) => ({
              ...q,
              correctId: res.corrections[q.id]?.correctId ?? q.correctId,
              explanation: res.corrections[q.id]?.explanation ?? q.explanation,
            })),
          },
        };
      } catch {
        toast.error("Server grading failed", { description: "Please try submitting again." });
        setIsSubmitting(false);
        return;
      }
    }

    const attempt = finalizeSessionToAttempt(toFinalize);
    setSubmitOpen(false);
    setIsSubmitting(false);
    router.push(`/quizzes/results?attemptId=${encodeURIComponent(attempt.id)}`);
  }

  function handleQuickStartSample() {
    const built = buildCalibratedQuiz({
      courseId: "cs229",
      documentId: "demo-cs229-lec08",
      documentTitle: "Lecture 08 · Backpropagation, Jacobian Flow & Residual Nets",
      workspaceId: "demo-cs229",
      chapterId: "all",
      chapterLabel: "Full lecture coverage (§1 – §5)",
      conceptIds: [
        "jacobian-chain-rule",
        "vanishing-gradients",
        "residual-connections",
        "computational-graphs",
      ],
      count: 8,
      difficulty: "exam",
      questionTypes: ["single-qcm", "conceptual-derivation"],
      customTitle: "Backpropagation & Gradient Flow",
    });
    const fresh = createActiveSession(built);
    saveActiveSession(fresh);
    setSession(fresh);
    toast("Calibrated CS 229 drill started");
  }

  // Vérification immédiate (quiz généré par System B) : le serveur renvoie la bonne réponse + l'explication.
  useEffect(() => {
    if (!session || session.quiz.isPreviewData || !session.instantCheckEnabled) return;
    const q = session.quiz.questions[session.currentIndex];
    const picked = q ? session.answers[q.id] : undefined;
    if (!q || !picked || session.checkedQuestions[q.id]) return;
    let cancelled = false;
    quizzesApi
      .check(session.quiz, q, picked)
      .then(({ correctId, explanation }) => {
        if (cancelled) return;
        setSession((prev) =>
          prev
            ? {
                ...prev,
                checkedQuestions: { ...prev.checkedQuestions, [q.id]: true },
                quiz: {
                  ...prev.quiz,
                  questions: prev.quiz.questions.map((x) =>
                    x.id === q.id ? { ...x, correctId, explanation } : x,
                  ),
                },
              }
            : prev,
        );
      })
      .catch(() => toast.error("Could not check this answer."));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.answers, session?.currentIndex, session?.instantCheckEnabled]);

  if (!hydrated) {
    return (
      <div className="mx-auto w-full max-w-[760px] space-y-5 px-4 py-8 sm:px-6">
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-[420px] rounded-xl" />
      </div>
    );
  }

  if (!session || !currentQuestion) {
    return (
      <div className="mx-auto flex w-full max-w-[760px] flex-col items-center px-4 py-14 sm:px-6">
        <Surface className="w-full">
          <EmptyState
            icon={Sparkles}
            title="No active quiz session"
            description="Configure a concept-targeted assessment in the Quiz Center, or launch a calibrated CS 229 Lecture 08 drill immediately."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button variant="gold" size="md" onClick={handleQuickStartSample} className="font-semibold">
                  <Sparkles className="size-4" aria-hidden />
                  Quick-Start CS 229 Drill (8 Qs)
                </Button>
                <Button variant="secondary" size="md" asChild>
                  <Link href="/quizzes">Open Quiz Center</Link>
                </Button>
                <Button variant="ghost" size="md" asChild>
                  <Link href="/quizzes/results">
                    <History className="size-4" aria-hidden />
                    Sample Results
                  </Link>
                </Button>
              </div>
            }
          />
        </Surface>
      </div>
    );
  }

  const selectedAnswer = session.answers[currentQuestion.id];
  const isFlagged = session.flaggedIds.includes(currentQuestion.id);
  const isChecked = Boolean(session.checkedQuestions[currentQuestion.id]);
  const isLastQuestion = currentIndex === totalCount - 1;
  const progressPct = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;

  const timerLow = session.remainingSeconds <= 120 && session.remainingSeconds > 30;
  const timerCritical = session.remainingSeconds <= 30;

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-5 px-4 py-6 sm:px-6 sm:py-8">
      {/* Assessment Top Bar */}
      <Surface className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExitOpen(true)}
              aria-label="Exit quiz session"
              className="-ml-1.5 text-fg-2"
            >
              <X className="size-4" aria-hidden />
              <span className="hidden sm:inline">Exit</span>
            </Button>
            <div className="h-5 w-px bg-line" aria-hidden />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-fg-2">
                  {session.quiz.courseCode}
                </span>
                <PreviewBadge feature="quizzes" />
              </div>
              <h1 className="truncate text-[15px] font-semibold leading-5 text-fg">
                {session.quiz.title}
              </h1>
            </div>
          </div>

          <div
            role="timer"
            aria-live="off"
            aria-label={`Time remaining ${formatClockTimer(session.remainingSeconds)}`}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold tabular transition-colors",
              timerCritical
                ? "border-[#f0d3cf] bg-danger-bg text-danger-ink"
                : timerLow
                  ? "border-[#f1dfb6] bg-warning-bg text-warning-ink"
                  : "border-line bg-canvas text-fg",
            )}
          >
            <Clock className="size-3.5" aria-hidden />
            {formatClockTimer(session.remainingSeconds)}
          </div>
        </div>

        {/* Progress strip + question metadata */}
        <div className="border-t border-line-subtle bg-canvas/55 px-4 py-3 sm:px-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold text-fg tabular">
                Question {currentIndex + 1} of {totalCount}
              </span>
              <span className="text-fg-3" aria-hidden>
                ·
              </span>
              <Badge tone="gold">{currentQuestion.concept}</Badge>
              <Badge tone="neutral" className="hidden sm:inline-flex">
                {QUESTION_TYPE_META[currentQuestion.questionType].badge}
              </Badge>
            </div>

            <span className="font-mono text-[11px] text-fg-2 tabular">
              {answeredCount}/{totalCount} answered
            </span>
          </div>
          <Progress
            value={progressPct}
            label={`Assessment completion: ${answeredCount} of ${totalCount} answered`}
          />
        </div>
      </Surface>

      {/* Question Overview Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Question navigator"
          className="no-scrollbar flex flex-wrap items-center gap-1.5"
        >
          {questions.map((q, idx) => {
            const isCurrent = idx === currentIndex;
            const answered = Boolean(session.answers[q.id]);
            const flagged = session.flaggedIds.includes(q.id);
            const checked = Boolean(session.checkedQuestions[q.id]);
            const checkedCorrect = checked && session.answers[q.id] === q.correctId;

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => navigateTo(idx)}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={`Question ${idx + 1}${answered ? ", answered" : ", unanswered"}${flagged ? ", flagged for review" : ""}`}
                className={cn(
                  "relative flex size-9 items-center justify-center rounded-md border font-mono text-xs font-medium tabular transition-all",
                  isCurrent
                    ? "border-ink bg-ink text-white shadow-xs ring-2 ring-gold/55"
                    : checked
                      ? checkedCorrect
                        ? "border-[#cfe6de] bg-success-bg text-success"
                        : "border-[#f0d3cf] bg-danger-bg text-danger-ink"
                      : answered
                        ? "border-gold-line bg-gold-tint text-fg hover:border-champagne"
                        : "border-line bg-surface text-fg-2 hover:border-[#cfcfca] hover:text-fg",
                )}
              >
                {idx + 1}
                {flagged && (
                  <span
                    aria-hidden
                    className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-gold ring-2 ring-canvas"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-fg-2">
          <Switch
            checked={session.instantCheckEnabled}
            onCheckedChange={toggleInstantCheck}
            aria-label="Toggle instant answer check"
          />
          <span>Instant check</span>
        </label>
      </div>

      {/* Directional Motion Question Card */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, x: direction * 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: direction * -20 }}
          transition={{ duration: 0.18, ease: EASE }}
        >
          <Surface className="overflow-hidden">
            {/* Prompt Section */}
            <div className="border-b border-line-subtle p-5 sm:p-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-gold-ink tabular">
                    Q{currentIndex + 1}
                  </span>
                  <span className="text-xs text-fg-3">·</span>
                  <span className="text-xs font-medium text-fg-2">
                    {DIFFICULTY_META[currentQuestion.difficulty].label}
                  </span>
                </div>
                {isFlagged && (
                  <Badge tone="gold" className="gap-1">
                    <Flag className="size-3 fill-current" aria-hidden />
                    Flagged for review
                  </Badge>
                )}
              </div>

              <h2 className="text-[17px] font-semibold leading-7 tracking-[-0.015em] text-fg sm:text-[18px] sm:leading-7">
                {currentQuestion.prompt}
              </h2>

              {currentQuestion.context && (
                <p className="mt-3 flex items-center gap-2 rounded-md border border-line-subtle bg-canvas px-3 py-2 text-xs leading-5 text-fg-2">
                  <BookOpen className="size-3.5 shrink-0 text-fg-3" aria-hidden />
                  <span>{currentQuestion.context}</span>
                </p>
              )}
            </div>

            {/* Tactile A-D Answer Options */}
            <div
              role="radiogroup"
              aria-label={`Answer choices for question ${currentIndex + 1}`}
              className="space-y-2.5 p-5 sm:p-7"
            >
              {currentQuestion.options.map((opt, optIdx) => {
                const keyLabel = OPTION_KEYS[optIdx] ?? opt.id;
                const isSelected = selectedAnswer === opt.id;
                const isCorrectOption = opt.id === currentQuestion.correctId;

                let optionStyle =
                  "border-line bg-surface text-fg hover:border-[#cfcfca] hover:bg-canvas/60";
                let keycapStyle = "border-line bg-surface-2 text-fg-2";

                if (isChecked) {
                  if (isCorrectOption) {
                    optionStyle = "border-[#b5dccf] bg-success-bg/80 text-fg";
                    keycapStyle = "border-success bg-success text-white";
                  } else if (isSelected && !isCorrectOption) {
                    optionStyle = "border-[#e6bab5] bg-danger-bg/85 text-fg";
                    keycapStyle = "border-danger bg-danger text-white";
                  } else {
                    optionStyle = "border-line-subtle bg-surface text-fg-2 opacity-70";
                  }
                } else if (isSelected) {
                  optionStyle = "border-gold-line bg-gold-tint text-fg shadow-xs";
                  keycapStyle = "border-ink bg-ink text-gold";
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isChecked}
                    onClick={() => selectOption(opt.id)}
                    className={cn(
                      "group flex min-h-[54px] w-full items-start gap-3.5 rounded-lg border px-4 py-3.5 text-left transition-all duration-150",
                      optionStyle,
                      isChecked && "cursor-default",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-colors",
                        keycapStyle,
                      )}
                    >
                      {keyLabel}
                    </span>

                    <span className="flex-1 text-sm leading-6">{opt.text}</span>

                    {isChecked && isCorrectOption && (
                      <CheckCircle2
                        className="mt-1 size-4 shrink-0 text-success"
                        aria-label="Correct option"
                      />
                    )}
                    {isChecked && isSelected && !isCorrectOption && (
                      <XCircle
                        className="mt-1 size-4 shrink-0 text-danger"
                        aria-label="Selected incorrect option"
                      />
                    )}
                  </button>
                );
              })}

              {/* Instant check feedback box */}
              {isChecked && (
                <div
                  role="status"
                  className={cn(
                    "mt-4 rounded-lg border p-4 text-[13px] leading-5",
                    selectedAnswer === currentQuestion.correctId
                      ? "border-[#cfe6de] bg-success-bg/60 text-fg"
                      : "border-[#f0d3cf] bg-danger-bg/60 text-fg",
                  )}
                >
                  <p className="font-semibold">
                    {selectedAnswer === currentQuestion.correctId
                      ? "Correct — concept rationale"
                      : `Incorrect — option ${currentQuestion.correctId} is correct`}
                  </p>
                  <p className="mt-1 text-fg-2">{currentQuestion.explanation}</p>
                  <p className="mt-2 font-mono text-[11px] text-fg-3">
                    Source: Page {currentQuestion.source.page} · §{currentQuestion.source.section}
                  </p>
                </div>
              )}
            </div>
          </Surface>
        </motion.div>
      </AnimatePresence>

      {/* Action Footer */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            disabled={currentIndex === 0}
            onClick={() => navigateTo(currentIndex - 1)}
          >
            <ArrowLeft className="size-4" aria-hidden />
            Previous
          </Button>

          <Button
            variant="secondary"
            size="md"
            aria-pressed={isFlagged}
            onClick={toggleFlag}
            className={cn(
              isFlagged && "border-gold-line bg-gold-tint text-gold-ink hover:bg-gold-tint",
            )}
          >
            <Flag className={cn("size-3.5", isFlagged && "fill-current")} aria-hidden />
            {isFlagged ? "Flagged" : "Flag for review"}
          </Button>
        </div>

        <div className="flex items-center justify-end gap-2">
          {!isLastQuestion && (
            <Button
              variant="primary"
              size="md"
              onClick={() => navigateTo(currentIndex + 1)}
            >
              Next Question
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          )}

          <Button
            variant={isLastQuestion || answeredCount === totalCount ? "gold" : "secondary"}
            size="md"
            onClick={() => setSubmitOpen(true)}
            className={cn(
              (isLastQuestion || answeredCount === totalCount) && "font-semibold",
            )}
          >
            <Send className="size-3.5" aria-hidden />
            Submit Quiz
          </Button>
        </div>
      </div>

      {/* Subtle Keyboard Shortcuts Legend */}
      <div className="hidden items-center justify-center gap-4 pt-1 text-[11px] text-fg-3 sm:flex">
        <span className="inline-flex items-center gap-1.5">
          <Kbd>A</Kbd>–<Kbd>D</Kbd> or <Kbd>1</Kbd>–<Kbd>4</Kbd> Select option
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Kbd>←</Kbd>
          <Kbd>→</Kbd> Navigate
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Kbd>F</Kbd> Flag question
        </span>
      </div>

      {/* Confirmation Dialogs */}
      <QuizExitDialog
        open={exitOpen}
        onOpenChange={setExitOpen}
        answeredCount={answeredCount}
        totalCount={totalCount}
        onSaveAndExit={() => {
          saveActiveSession(session);
          setExitOpen(false);
          toast("Session saved — resume anytime from the Quiz Center.");
          router.push("/quizzes");
        }}
        onDiscardAndExit={() => {
          clearActiveSession();
          setExitOpen(false);
          toast("Quiz session discarded.");
          router.push("/quizzes");
        }}
      />

      <QuizSubmitDialog
        open={effectiveSubmitOpen}
        onOpenChange={setSubmitOpen}
        answeredCount={answeredCount}
        unansweredCount={unansweredCount}
        flaggedCount={flaggedCount}
        totalCount={totalCount}
        isSubmitting={isSubmitting}
        timeExpired={isTimeUp}
        onJumpToFirstUnanswered={() => {
          const idx = questions.findIndex((q) => !session.answers[q.id]);
          if (idx >= 0) navigateTo(idx);
        }}
        onJumpToFirstFlagged={() => {
          const idx = questions.findIndex((q) => session.flaggedIds.includes(q.id));
          if (idx >= 0) navigateTo(idx);
        }}
        onConfirmSubmit={() => void handleConfirmSubmit()}
      />
    </div>
  );
}
