import { api } from "@/lib/api/client";

export interface BackendQuizListItem {
  id: string;
  title: string;
  course_key: string;
  mode: string;
  difficulty: string;
  created_at: string;
  attempts: number;
}

export interface BackendQuizQuestion {
  id: number;
  position: number;
  text: string;
  prompt: string;
  type: string;
  concept: string;
  conceptId: string;
  difficulty: string;
  source: { page?: number; section?: string } | null;
  choices: Array<{ id: number; position: number; text: string }>;
  options: Array<{ id: string; text: string }>;
}

export interface BackendGeneratedQuiz {
  id: string;
  title: string;
  difficulty: string;
  mode: string;
  course_key: string;
  document_id: string;
  status: string;
  created_at: string;
  questions: BackendQuizQuestion[];
}

export interface BackendQuizGenerateResponse {
  request_id: string;
  status: string;
  retrieval_status: string | null;
  attempts: number;
  mode: string | null;
  quiz: BackendGeneratedQuiz | null;
}

export interface BackendQuizHistoryRow {
  attempt_id: string;
  activity_id: string;
  title: string;
  document_id: string;
  mode: string;
  attempt_number: number;
  completed_at: string | null;
  score: number;
  correct_count: number;
  total_questions: number;
}

export interface BackendQuizAttemptDetail extends BackendQuizHistoryRow {
  results: Array<{
    question_id: number;
    prompt: string;
    concept: string;
    concept_id: string;
    is_correct: boolean;
    selected_choice_ids: number[];
    correct_choice_ids: number[];
    explanation: string;
    difficulty: string;
    source: { page?: number; section?: string } | null;
    options: Array<{ id: number; text: string }>;
  }>;
}

export const quizzesApi = {
  available: true as const,

  list: () => api.get<BackendQuizListItem[]>("/quizzes/"),

  detail: (quizId: string) => api.get<BackendGeneratedQuiz>(`/quizzes/${quizId}/`),

  generate: (input: {
    document_id?: string;
    query?: string;
    count: number;
    difficulty?: string;
    types?: string[];
  }) => api.post<BackendQuizGenerateResponse>("/quizzes/generate/", input),

  submit: (quizId: string, answers: Record<string, string>) =>
    api.post<BackendQuizAttemptDetail>(`/quizzes/${quizId}/submit/`, { answers }),

  checkQuestion: (quizId: string, questionId: string, choiceId: string) =>
    api.post<{
      question_id: number;
      is_correct: boolean;
      correct_choice_ids: number[];
      correct_id: string | null;
      explanation: string;
      source: { page?: number; section?: string } | null;
    }>(`/quizzes/${quizId}/questions/${questionId}/check/`, {
      choice_id: Number(choiceId),
    }),

  history: () => api.get<BackendQuizHistoryRow[]>("/quizzes/history/"),

  attemptDetail: (attemptId: string) =>
    api.get<BackendQuizAttemptDetail>(`/quizzes/attempts/${attemptId}/`),
};
