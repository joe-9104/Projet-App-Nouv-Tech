"use client";

import type {
  ActiveQuizPayload,
  ActiveQuizSession,
  CompletedQuizAttempt,
} from "./quiz-types";
import { QUESTION_BANK } from "./question-bank";
import { previewConcepts } from "@/mocks/learning";
import {
  confidenceFromObservations,
  masteryState,
  MIN_OBSERVATIONS,
} from "@/lib/mastery";
import type { ConfidenceLevel, MasteryState } from "@/types/learning";

const ACTIVE_SESSION_KEY = "athenia.quiz.activeSession.v1";
const COMPLETED_ATTEMPTS_KEY = "athenia.quiz.completedAttempts.v1";
const STUDY_PLAN_QUEUE_KEY = "athenia.quiz.studyPlanConcepts.v1";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

// ─────────────────────────── Sample Completed Attempt ───────────────────────────

const sampleQuestions = QUESTION_BANK.filter((q) =>
  [
    "cs229-q1",
    "cs229-q2",
    "cs229-q3",
    "cs229-q4",
    "cs229-q5",
    "cs229-q6",
    "cs229-q7",
    "cs229-q8",
    "cs229-q9",
    "cs229-q10",
  ].includes(q.id),
);

export const SAMPLE_COMPLETED_ATTEMPT: CompletedQuizAttempt = {
  id: "sample-attempt-cs229",
  isSample: true,
  completedAt: "2026-12-04T21:30:00.000Z",
  durationSeconds: 9 * 60 + 18,
  correctCount: 8,
  incorrectCount: 2,
  unansweredCount: 0,
  totalCount: 10,
  scorePercent: 80,
  flaggedIds: ["cs229-q8"],
  answers: {
    "cs229-q1": "C",
    "cs229-q2": "B",
    "cs229-q3": "A",
    "cs229-q4": "A",
    "cs229-q5": "B",
    "cs229-q6": "B",
    "cs229-q7": "B",
    "cs229-q8": "A", // Wrong — correct is C (Page 16 · §5. Residual Connections)
    "cs229-q9": "A", // Wrong — correct is B (Page 17 · §5.2 Identity Mappings)
    "cs229-q10": "A",
  },
  quiz: {
    id: "sample-quiz-cs229",
    title: "Backpropagation & Gradient Flow",
    courseId: "cs229",
    courseCode: "CS 229",
    documentId: "demo-cs229-lec08",
    documentTitle: "Lecture 08 · Backpropagation, Jacobian Flow & Residual Nets",
    workspaceId: "demo-cs229",
    chapterId: "all",
    chapterLabel: "Full lecture coverage (§1 – §5)",
    difficulty: "exam",
    questionTypes: ["single-qcm", "conceptual-derivation", "multi-select"],
    targetConceptIds: [
      "computational-graphs",
      "reverse-mode-ad",
      "jacobian-chain-rule",
      "vanishing-gradients",
      "residual-connections",
      "activation-functions",
    ],
    timeLimitSeconds: 15 * 60,
    isPreviewData: true,
    questions: sampleQuestions,
  },
};

// ─────────────────────────── Storage Operations ───────────────────────────

export function createActiveSession(quiz: ActiveQuizPayload): ActiveQuizSession {
  return {
    quiz,
    answers: {},
    checkedQuestions: {},
    flaggedIds: [],
    currentIndex: 0,
    startedAt: Date.now(),
    remainingSeconds: quiz.timeLimitSeconds,
    instantCheckEnabled: false,
  };
}

export function loadActiveSession(): ActiveQuizSession | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveQuizSession;
    if (!parsed?.quiz?.questions?.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: ActiveQuizSession): void {
  if (!isBrowser()) return;
  try {
    window.sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearActiveSession(): void {
  if (!isBrowser()) return;
  try {
    window.sessionStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function loadCompletedAttempts(): CompletedQuizAttempt[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(COMPLETED_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CompletedQuizAttempt[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function finalizeSessionToAttempt(session: ActiveQuizSession): CompletedQuizAttempt {
  const { quiz, answers, flaggedIds, startedAt, remainingSeconds } = session;
  let correctCount = 0;
  let unansweredCount = 0;

  for (const q of quiz.questions) {
    const selected = answers[q.id];
    if (!selected) {
      unansweredCount += 1;
    } else if (selected === q.correctId) {
      correctCount += 1;
    }
  }

  const totalCount = quiz.questions.length;
  const incorrectCount = totalCount - correctCount - unansweredCount;
  const scorePercent = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  const timerElapsed = quiz.timeLimitSeconds - Math.max(0, remainingSeconds);
  const wallElapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
  const durationSeconds = Math.max(1, timerElapsed > 0 ? timerElapsed : wallElapsed);

  const attempt: CompletedQuizAttempt = {
    id: `attempt-${Date.now()}`,
    quiz,
    answers,
    flaggedIds,
    completedAt: new Date().toISOString(),
    durationSeconds,
    correctCount,
    incorrectCount: incorrectCount + unansweredCount,
    unansweredCount,
    totalCount,
    scorePercent,
  };

  if (isBrowser()) {
    try {
      const existing = loadCompletedAttempts().filter((a) => a.id !== attempt.id);
      const next = [attempt, ...existing].slice(0, 15);
      window.localStorage.setItem(COMPLETED_ATTEMPTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }

  clearActiveSession();
  return attempt;
}

export function loadStudyPlanConceptQueue(): string[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STUDY_PLAN_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleStudyPlanConcept(conceptId: string): { added: boolean; next: string[] } {
  const current = loadStudyPlanConceptQueue();
  const exists = current.includes(conceptId);
  const next = exists ? current.filter((id) => id !== conceptId) : [...current, conceptId];
  if (isBrowser()) {
    try {
      window.localStorage.setItem(STUDY_PLAN_QUEUE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return { added: !exists, next };
}

// ─────────────────────────── Learner-Model Breakdown ───────────────────────────

export interface ConceptPerformanceRow {
  conceptId: string;
  conceptName: string;
  correct: number;
  total: number;
  sessionAccuracy: number;
  priorObservations: number;
  cumulativeObservations: number;
  cumulativeAccuracy: number | null;
  mastery: MasteryState;
  confidence: ConfidenceLevel;
  insufficientObservations: boolean;
  minPage: number;
  maxPage: number;
  sections: string[];
  workspaceId: string;
}

/**
 * Computes per-concept quiz performance AND integrates with Athenia's learner model (`lib/mastery.ts`).
 * Strictly enforces: concepts with < MIN_OBSERVATIONS (3) cumulative observations remain `unknown`.
 */
export function computeConceptBreakdown(attempt: CompletedQuizAttempt): ConceptPerformanceRow[] {
  const groups = new Map<
    string,
    {
      conceptName: string;
      correct: number;
      total: number;
      pages: number[];
      sections: Set<string>;
      workspaceId: string;
    }
  >();

  for (const q of attempt.quiz.questions) {
    const entry = groups.get(q.conceptId) ?? {
      conceptName: q.concept,
      correct: 0,
      total: 0,
      pages: [],
      sections: new Set<string>(),
      workspaceId: q.workspaceId || attempt.quiz.workspaceId,
    };
    entry.total += 1;
    if (attempt.answers[q.id] === q.correctId) {
      entry.correct += 1;
    }
    entry.pages.push(q.source.page);
    entry.sections.add(q.source.section);
    groups.set(q.conceptId, entry);
  }

  const rows: ConceptPerformanceRow[] = [];

  for (const [conceptId, data] of groups.entries()) {
    const sessionAccuracy = Math.round((data.correct / data.total) * 100);
    const baseConcept = previewConcepts.find((c) => c.id === conceptId);
    const priorObservations = baseConcept?.observations ?? 0;
    const priorAccuracy = baseConcept?.accuracy ?? null;

    const cumulativeObservations = priorObservations + data.total;
    const insufficientObservations = cumulativeObservations < MIN_OBSERVATIONS;

    let rawCombinedAccuracy: number;
    if (priorAccuracy !== null && priorObservations > 0) {
      rawCombinedAccuracy = Math.round(
        (priorAccuracy * priorObservations + sessionAccuracy * data.total) /
          cumulativeObservations,
      );
    } else {
      rawCombinedAccuracy = sessionAccuracy;
    }

    const cumulativeAccuracy = insufficientObservations ? null : rawCombinedAccuracy;
    const mastery = masteryState(cumulativeAccuracy, cumulativeObservations);
    const confidence = confidenceFromObservations(cumulativeObservations);

    const minPage = Math.min(...data.pages);
    const maxPage = Math.max(...data.pages);

    rows.push({
      conceptId,
      conceptName: data.conceptName,
      correct: data.correct,
      total: data.total,
      sessionAccuracy,
      priorObservations,
      cumulativeObservations,
      cumulativeAccuracy,
      mastery,
      confidence,
      insufficientObservations,
      minPage,
      maxPage,
      sections: Array.from(data.sections),
      workspaceId: data.workspaceId,
    });
  }

  return rows.sort((a, b) => a.sessionAccuracy - b.sessionAccuracy);
}

export function formatDurationHuman(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs.toString().padStart(2, "0")}s`;
}

export function formatClockTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}
