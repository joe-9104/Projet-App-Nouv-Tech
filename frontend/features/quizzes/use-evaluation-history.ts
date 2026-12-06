"use client";

import { useMemo, useSyncExternalStore } from "react";
import { loadCompletedAttempts, SAMPLE_COMPLETED_ATTEMPT } from "./quiz-store";
import { QUESTION_BANK } from "./question-bank";
import type { BankQuestion, CompletedQuizAttempt } from "./quiz-types";
import { useLearnerDataMode } from "@/features/analytics/use-data-mode";
import { useAuth } from "@/features/auth/auth-provider";
import type { AssessmentHistoryRecord } from "@/types/learner";
import {
  systemBToCActivityPayloadSchema,
  type SystemBToCActivityPayload,
  type SystemBToCAnswerItem,
} from "@/types/system-b-to-c";

const COMPLETED_ATTEMPTS_KEY = "athenia.quiz.completedAttempts.v1";

export interface AnswerCorrectionDetail {
  questionId: string;
  conceptId: string;
  conceptName: string;
  prompt: string;
  studentAnswerId: string | null;
  studentAnswerText: string | null;
  expectedAnswerId: string;
  expectedAnswerText: string;
  isCorrect: boolean;
  pointsObtained: number;
  pointsMax: number;
  explanation: string;
  sourcePage: number;
  sourceSection: string;
  workspaceId: string;
}

export interface EvaluationHistoryRecord extends AssessmentHistoryRecord {
  /** Full interactive attempt when available (enables QuizQuestionReview reuse). */
  attempt?: CompletedQuizAttempt;
  /** Structured per-question breakdown for answer-by-answer table and correction modal. */
  answerDetails: AnswerCorrectionDetail[];
  /** Total points obtained summed from payload.answers. */
  pointsObtained: number;
  /** Total max points summed from payload.answers. */
  pointsMax: number;
  /** Validation state against the official Page-19 Zod schema. */
  payloadValid: boolean;
}

export interface EvaluationHistorySummary {
  totalEvaluations: number;
  averageScore: number | null;
  totalQuestionsAnswered: number;
  distinctConceptsCount: number;
}

// ─────────────────────── Local Attempts External Store ───────────────────────

let cachedRawAttempts: string | null | undefined = undefined;
let cachedLocalAttempts: CompletedQuizAttempt[] = [];
const EMPTY_ATTEMPTS: CompletedQuizAttempt[] = [];

function getLocalAttemptsSnapshot(): CompletedQuizAttempt[] {
  if (typeof window === "undefined") return EMPTY_ATTEMPTS;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(COMPLETED_ATTEMPTS_KEY);
  } catch {
    return EMPTY_ATTEMPTS;
  }
  if (raw === cachedRawAttempts) {
    return cachedLocalAttempts;
  }
  cachedRawAttempts = raw;
  cachedLocalAttempts = loadCompletedAttempts();
  return cachedLocalAttempts;
}

function getServerAttemptsSnapshot(): CompletedQuizAttempt[] {
  return EMPTY_ATTEMPTS;
}

function subscribeLocalAttempts(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => callback();
  window.addEventListener("storage", onChange);
  window.addEventListener("focus", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("focus", onChange);
  };
}

// ─────────────────────── Preview Sample Attempts (4 Courses) ───────────────────────

function pickQuestions(ids: string[]): BankQuestion[] {
  const map = new Map(QUESTION_BANK.map((q) => [q.id, q]));
  return ids.map((id) => map.get(id)).filter((q): q is BankQuestion => Boolean(q));
}

function buildSampleAttempt(config: {
  id: string;
  quizId: string;
  title: string;
  courseId: string;
  courseCode: string;
  documentId: string;
  documentTitle: string;
  workspaceId: string;
  chapterId: string;
  chapterLabel: string;
  difficulty: CompletedQuizAttempt["quiz"]["difficulty"];
  questionIds: string[];
  wrongAnswers: Record<string, string>;
  flaggedIds: string[];
  durationSeconds: number;
  completedAt: string;
}): CompletedQuizAttempt {
  const questions = pickQuestions(config.questionIds);
  const answers: Record<string, string> = {};
  let correctCount = 0;

  for (const q of questions) {
    const chosen = config.wrongAnswers[q.id] ?? q.correctId;
    answers[q.id] = chosen;
    if (chosen === q.correctId) correctCount += 1;
  }

  const totalCount = questions.length;
  const incorrectCount = totalCount - correctCount;
  const scorePercent = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  return {
    id: config.id,
    isSample: true,
    completedAt: config.completedAt,
    durationSeconds: config.durationSeconds,
    correctCount,
    incorrectCount,
    unansweredCount: 0,
    totalCount,
    scorePercent,
    flaggedIds: config.flaggedIds,
    answers,
    quiz: {
      id: config.quizId,
      title: config.title,
      courseId: config.courseId,
      courseCode: config.courseCode,
      documentId: config.documentId,
      documentTitle: config.documentTitle,
      workspaceId: config.workspaceId,
      chapterId: config.chapterId,
      chapterLabel: config.chapterLabel,
      difficulty: config.difficulty,
      questionTypes: Array.from(new Set(questions.map((q) => q.questionType))),
      targetConceptIds: Array.from(new Set(questions.map((q) => q.conceptId))),
      timeLimitSeconds: totalCount * 90,
      isPreviewData: true,
      questions,
    },
  };
}

let cachedPreviewAttempts: CompletedQuizAttempt[] | null = null;

function getPreviewSampleAttempts(): CompletedQuizAttempt[] {
  if (cachedPreviewAttempts) return cachedPreviewAttempts;

  const now = typeof window !== "undefined" ? Date.now() : Date.UTC(2026, 11, 4, 23, 0, 0);
  const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
  const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();

  // 1. CS 229 — matches SAMPLE_COMPLETED_ATTEMPT (8/10 = 80%, recent today)
  const cs229Attempt: CompletedQuizAttempt = {
    ...SAMPLE_COMPLETED_ATTEMPT,
    completedAt: hoursAgo(2),
  };

  // 2. STAT 310 — Bayesian Conjugate Priors & Posteriors (3/5 = 60%, 4 days ago)
  const stat310Attempt = buildSampleAttempt({
    id: "sample-attempt-stat310",
    quizId: "sample-quiz-stat310",
    title: "Conjugate Priors & Posterior Updates",
    courseId: "stat310",
    courseCode: "STAT 310",
    documentId: "demo-stat310-lec04",
    documentTitle: "Chapter 04 · Bayesian Inference & Conjugacy",
    workspaceId: "demo-stat310",
    chapterId: "stat310-ch1",
    chapterLabel: "Chapter 04 (§4.1 – §4.3)",
    difficulty: "exam",
    questionIds: ["stat310-q1", "stat310-q2", "stat310-q3", "stat310-q4", "stat310-q5"],
    wrongAnswers: {
      "stat310-q2": "B", // Beta(12, 17) instead of Beta(12, 8)
      "stat310-q5": "B", // MAP plug-in instead of posterior predictive expectation
    },
    flaggedIds: ["stat310-q5"],
    durationSeconds: 6 * 60 + 42,
    completedAt: daysAgo(4),
  });

  // 3. MATH 240 — SVD, Low-Rank Approximation & Spectral Theory (7/8 = 88%, 14 days ago)
  const math240Attempt = buildSampleAttempt({
    id: "sample-attempt-math240",
    quizId: "sample-quiz-math240",
    title: "SVD, Low-Rank Approximation & Convexity",
    courseId: "math240",
    courseCode: "MATH 240",
    documentId: "demo-math240-lec05",
    documentTitle: "Lecture 05 · SVD, Spectral Theorem & Optimization",
    workspaceId: "demo-math240",
    chapterId: "all",
    chapterLabel: "Lecture 05 (§1 – §4)",
    difficulty: "exam",
    questionIds: [
      "math240-q1",
      "math240-q2",
      "math240-q3",
      "math240-q4",
      "math240-q5",
      "math240-q6",
      "math240-q7",
      "math240-q8",
    ],
    wrongAnswers: {
      "math240-q7": "B", // Sublinear instead of linear (1 - μ/L)^t
    },
    flaggedIds: ["math240-q7"],
    durationSeconds: 11 * 60 + 5,
    completedAt: daysAgo(14),
  });

  // 4. CS 242 — Raft Consensus, Safety & Logical Clocks (9/10 = 90%, 34 days ago)
  const cs242Attempt = buildSampleAttempt({
    id: "sample-attempt-cs242",
    quizId: "sample-quiz-cs242",
    title: "Raft Consensus, Safety & Vector Clocks",
    courseId: "cs242",
    courseCode: "CS 242",
    documentId: "demo-cs242-lec06",
    documentTitle: "Paper Notes 06 · Raft & Distributed Time",
    workspaceId: "demo-cs242",
    chapterId: "all",
    chapterLabel: "Paper Notes 06 (§1 – §5)",
    difficulty: "exam",
    questionIds: [
      "cs242-q1",
      "cs242-q2",
      "cs242-q3",
      "cs242-q4",
      "cs242-q5",
      "cs242-q6",
      "cs242-q7",
      "cs242-q8",
      "cs242-q9",
      "cs242-q10",
    ],
    wrongAnswers: {
      "cs242-q7": "B", // ±(T₁ - T₀) instead of ±((T₁ - T₀)/2 - d_min)
    },
    flaggedIds: ["cs242-q7"],
    durationSeconds: 12 * 60 + 24,
    completedAt: daysAgo(34),
  });

  cachedPreviewAttempts = [cs229Attempt, stat310Attempt, math240Attempt, cs242Attempt];
  return cachedPreviewAttempts;
}

// ─────────────────────── Page-19 System B -> C Converter ───────────────────────

function normalizeIsoTimestamp(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString();
  }
  return d.toISOString();
}

export function attemptToEvaluationRecord(
  attempt: CompletedQuizAttempt,
  userId: string,
  source: "local_session" | "preview_sample",
): EvaluationHistoryRecord {
  const completedIso = normalizeIsoTimestamp(attempt.completedAt);

  const answers: SystemBToCAnswerItem[] = [];
  const answerDetails: AnswerCorrectionDetail[] = [];
  const conceptNamesSet = new Set<string>();

  for (const q of attempt.quiz.questions) {
    const selectedId = attempt.answers[q.id] ?? null;
    const isCorrect = selectedId === q.correctId;
    const pointsObtained = isCorrect ? 1 : 0;
    const pointsMax = 1;

    answers.push({
      question_id: q.id,
      concept_id: q.conceptId,
      is_correct: isCorrect,
      points_obtained: pointsObtained,
      points_max: pointsMax,
    });

    const studentOpt = selectedId ? q.options.find((o) => o.id === selectedId) : undefined;
    const expectedOpt = q.options.find((o) => o.id === q.correctId);

    answerDetails.push({
      questionId: q.id,
      conceptId: q.conceptId,
      conceptName: q.concept,
      prompt: q.prompt,
      studentAnswerId: selectedId,
      studentAnswerText: studentOpt?.text ?? null,
      expectedAnswerId: q.correctId,
      expectedAnswerText: expectedOpt?.text ?? q.correctId,
      isCorrect,
      pointsObtained,
      pointsMax,
      explanation: q.explanation,
      sourcePage: q.source.page,
      sourceSection: q.source.section,
      workspaceId: q.workspaceId || attempt.quiz.workspaceId,
    });

    conceptNamesSet.add(q.concept);
  }

  const totalQuestions = Math.max(1, attempt.totalCount || answers.length);
  const score = Math.min(100, Math.max(0, Math.round(attempt.scorePercent)));
  const documentId = attempt.quiz.realDocumentMeta?.id ?? attempt.quiz.documentId;
  const documentTitle =
    attempt.quiz.realDocumentMeta?.originalFilename ?? attempt.quiz.documentTitle;

  const rawPayload: SystemBToCActivityPayload = {
    user_id: userId,
    activity_id: attempt.id,
    activity_type: "QCM",
    score,
    total_questions: totalQuestions,
    completed_at: completedIso,
    document_id: documentId,
    answers,
  };

  const validation = systemBToCActivityPayloadSchema.safeParse(rawPayload);
  const validatedPayload = validation.success ? validation.data : rawPayload;

  const pointsObtained = validatedPayload.answers.reduce((acc, a) => acc + a.points_obtained, 0);
  const pointsMax = validatedPayload.answers.reduce((acc, a) => acc + a.points_max, 0);

  return {
    id: attempt.id,
    title: attempt.quiz.title,
    courseId: attempt.quiz.courseId,
    courseCode: attempt.quiz.courseCode,
    documentId,
    documentTitle,
    activityType: "QCM",
    score: validatedPayload.score,
    correctCount: attempt.correctCount,
    totalQuestions: validatedPayload.total_questions,
    elapsedSeconds: attempt.durationSeconds,
    completedAt: validatedPayload.completed_at,
    status: "completed",
    conceptsEvaluated: Array.from(conceptNamesSet),
    payload: validatedPayload,
    attemptId: attempt.id,
    source,
    attempt,
    answerDetails,
    pointsObtained,
    pointsMax,
    payloadValid: validation.success,
  };
}

// ─────────────────────── Public Hook ───────────────────────

export function useEvaluationHistory() {
  const { isZeroHistory } = useLearnerDataMode();
  const { user } = useAuth();
  const localAttempts = useSyncExternalStore(
    subscribeLocalAttempts,
    getLocalAttemptsSnapshot,
    getServerAttemptsSnapshot,
  );

  const userId = user ? String(user.id) : "student-preview";

  const { records, localCount, previewCount, summary } = useMemo(() => {
    const localRecords = localAttempts
      .filter((a) => !a.isSample && a.quiz?.questions?.length > 0)
      .map((a) => attemptToEvaluationRecord(a, userId, "local_session"));

    const previewRecords = isZeroHistory
      ? []
      : getPreviewSampleAttempts().map((a) =>
          attemptToEvaluationRecord(a, userId, "preview_sample"),
        );

    const combined = [...localRecords, ...previewRecords].sort(
      (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
    );

    const totalEvaluations = combined.length;
    const totalQuestionsAnswered = combined.reduce((sum, r) => sum + r.totalQuestions, 0);
    const averageScore =
      totalEvaluations > 0
        ? Math.round(combined.reduce((sum, r) => sum + r.score, 0) / totalEvaluations)
        : null;

    const distinctConcepts = new Set<string>();
    for (const rec of combined) {
      for (const a of rec.payload.answers) {
        distinctConcepts.add(a.concept_id);
      }
    }

    const summaryStats: EvaluationHistorySummary = {
      totalEvaluations,
      averageScore,
      totalQuestionsAnswered,
      distinctConceptsCount: distinctConcepts.size,
    };

    return {
      records: combined,
      localCount: localRecords.length,
      previewCount: previewRecords.length,
      summary: summaryStats,
    };
  }, [localAttempts, isZeroHistory, userId]);

  return {
    records,
    localCount,
    previewCount,
    summary,
    isZeroHistory,
    hasPreviewSamples: previewCount > 0,
  };
}
