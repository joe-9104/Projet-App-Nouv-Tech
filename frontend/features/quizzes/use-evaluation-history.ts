"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { quizzesApi, type BackendQuizHistoryRow } from "./quizzes.api";
import type { CompletedQuizAttempt } from "./quiz-types";
import { useAuth } from "@/features/auth/auth-provider";
import type { AssessmentHistoryRecord } from "@/types/learner";
import type { SystemBToCActivityPayload } from "@/types/system-b-to-c";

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
  attempt?: CompletedQuizAttempt;
  answerDetails: AnswerCorrectionDetail[];
  pointsObtained: number;
  pointsMax: number;
  payloadValid: boolean;
}

export interface EvaluationHistorySummary {
  totalEvaluations: number;
  averageScore: number | null;
  totalQuestionsAnswered: number;
  distinctConceptsCount: number;
}

function normalizeIsoTimestamp(raw: string | null): string {
  if (!raw) return new Date().toISOString();
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function backendRowToRecord(row: BackendQuizHistoryRow, userId: string): EvaluationHistoryRecord {
  const completedIso = normalizeIsoTimestamp(row.completed_at);
  const score = Math.min(100, Math.max(0, Math.round(row.score)));
  const totalQuestions = Math.max(1, row.total_questions);

  const payload: SystemBToCActivityPayload = {
    user_id: userId,
    activity_id: row.attempt_id,
    activity_type: "QCM",
    score,
    total_questions: totalQuestions,
    completed_at: completedIso,
    document_id: row.document_id || "unknown",
    answers: [],
  };

  return {
    id: row.attempt_id,
    title: row.title || "Quiz Evaluation",
    courseId: row.document_id || "general",
    courseCode: (row.mode || "QCM").toUpperCase(),
    documentId: row.document_id || "",
    documentTitle: row.title || "Course Document",
    activityType: "QCM",
    score,
    correctCount: row.correct_count,
    totalQuestions,
    elapsedSeconds: 0,
    completedAt: completedIso,
    status: "completed",
    conceptsEvaluated: [],
    payload,
    attemptId: row.attempt_id,
    source: "server",
    answerDetails: [],
    pointsObtained: row.correct_count,
    pointsMax: totalQuestions,
    payloadValid: true,
  };
}

/**
 * Fetches ONLY real graded evaluation attempts for the authenticated user
 * from Django GET /api/quizzes/history/. Never reads leftover browser localStorage
 * or injects sample/dummy attempts.
 */
export function useEvaluationHistory() {
  const { user } = useAuth();

  const historyQuery = useQuery({
    queryKey: ["quizzes", "history", user?.id ?? "anon"],
    queryFn: quizzesApi.history,
    enabled: Boolean(user),
    staleTime: 15_000,
    retry: false,
  });

  const userId = user ? String(user.id) : "";

  const { records, summary } = useMemo(() => {
    const serverRows = Array.isArray(historyQuery.data) ? historyQuery.data : [];
    const serverRecords = serverRows
      .map((row) => backendRowToRecord(row, userId))
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());

    const totalEvaluations = serverRecords.length;
    const totalQuestionsAnswered = serverRecords.reduce((sum, r) => sum + r.totalQuestions, 0);
    const averageScore =
      totalEvaluations > 0
        ? Math.round(serverRecords.reduce((sum, r) => sum + r.score, 0) / totalEvaluations)
        : null;

    const distinctConcepts = new Set<string>();
    for (const rec of serverRecords) {
      for (const a of rec.payload.answers) {
        distinctConcepts.add(a.concept_id);
      }
    }

    return {
      records: serverRecords,
      summary: {
        totalEvaluations,
        averageScore,
        totalQuestionsAnswered,
        distinctConceptsCount: distinctConcepts.size,
      } satisfies EvaluationHistorySummary,
    };
  }, [historyQuery.data, userId]);

  return {
    records,
    localCount: 0,
    previewCount: 0,
    summary,
    isLoading: historyQuery.isLoading,
    isError: historyQuery.isError,
    isZeroHistory: records.length === 0,
    hasPreviewSamples: false,
  };
}
