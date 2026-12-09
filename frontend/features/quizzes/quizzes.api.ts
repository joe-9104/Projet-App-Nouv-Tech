import { api } from "@/lib/api/client";
import type {
  ActiveQuizPayload,
  BankQuestion,
  QuestionTypeId,
  QuizDifficulty,
} from "./quiz-types";

/**
 * Quiz API — System B (Django).
 * POST /api/quizzes/generate/            -> generate()
 * POST /api/quizzes/<id>/questions/<qid>/check/ -> check()   (instant check)
 * POST /api/quizzes/<id>/submit/         -> submit()
 *
 * Les ids d'options du frontend sont les LETTRES (A, B, C, D) : le clavier de la session
 * utilise "A".."D". Le vrai id du choix côté serveur est gardé dans option.serverId.
 */

interface ServerOption { id: string; label: string; text: string }
interface ServerQuestion {
  id: number;
  prompt: string;
  context: string;
  format: QuestionTypeId;
  concept: string;
  conceptId: string;
  difficulty: string;
  source: { page: number; section: string } | null;
  options: ServerOption[];
}
interface ServerQuiz {
  id: string;
  title: string;
  difficulty_id: QuizDifficulty;
  time_limit_seconds: number;
  course_code: string;
  document_title: string;
  chapter_id: string;
  chapter_label: string;
  questions: ServerQuestion[];
}
interface GenerateResponse {
  status: "succeeded" | "insufficient_context" | "failed" | string;
  quiz: ServerQuiz | null;
}
interface CheckResponse { is_correct: boolean; correct_id: string | null; explanation: string }
interface SubmitResponse {
  attempt_id: string;
  score: number;
  results: { question_id: number; correct_id: string | null; explanation: string; is_correct: boolean }[];
}

export interface GenerateInput {
  course_id?: string;
  document_id?: string;
  concept_ids?: string[];

  // Nouveaux champs pour contrôler la génération
  query?: string;
  mode?: "general" | "auto";

  count: number;
  difficulty: string;
  types: string[];
  course_code?: string;
  document_title?: string;
  chapter_id?: string;
  chapter_label?: string;
  page_start?: number;
  page_end?: number;
  title?: string;
}

function toActiveQuiz(q: ServerQuiz, input: GenerateInput): ActiveQuizPayload {
  const documentId = input.document_id ?? "";
  const questions: BankQuestion[] = q.questions.map((sq) => ({
    id: String(sq.id),
    serverId: sq.id,
    conceptId: sq.conceptId,
    concept: sq.concept,
    prompt: sq.prompt,
    context: sq.context || undefined,
    options: sq.options.map((o) => ({ id: o.label, text: o.text, serverId: o.id })),
    correctId: "",            // inconnu avant check()/submit() : le serveur ne le révèle pas
    explanation: "",
    source: sq.source ?? { page: 1, section: "" },
    courseId: input.course_id ?? "",
    courseCode: q.course_code,
    documentId,
    documentTitle: q.document_title,
    workspaceId: documentId,
    chapterId: q.chapter_id,
    difficulty: q.difficulty_id,
    questionType: sq.format,
  }));
  return {
    id: q.id,
    title: q.title,
    courseId: input.course_id ?? "",
    courseCode: q.course_code,
    documentId,
    documentTitle: q.document_title,
    workspaceId: documentId,
    chapterId: q.chapter_id,
    chapterLabel: q.chapter_label,
    difficulty: q.difficulty_id,
    questionTypes: Array.from(new Set(questions.map((x) => x.questionType))),
    targetConceptIds: Array.from(new Set(questions.map((x) => x.conceptId))),
    timeLimitSeconds: q.time_limit_seconds,
    isPreviewData: false,
    questions,
  };
}

const letterToServerId = (q: BankQuestion, letter: string) =>
  q.options.find((o) => o.id === letter)?.serverId;
const serverIdToLetter = (q: BankQuestion, serverId: string | null) =>
  q.options.find((o) => o.serverId === serverId)?.id ?? "";

export const quizzesApi = {
  available: true as const,

  generate: async (input: GenerateInput): Promise<ActiveQuizPayload> => {
    const res = await api.post<GenerateResponse>("/quizzes/generate/", input);
    if (res.status !== "succeeded" || !res.quiz) {
      throw new Error(
        res.status === "insufficient_context"
          ? "Le document ne contient pas assez de contenu indexé pour ce quiz."
          : "La génération du quiz a échoué. Réessayez.",
      );
    }
    return toActiveQuiz(res.quiz, input);
  },

  /** Vérification immédiate d'UNE question : renvoie la bonne lettre + l'explication. */
  check: async (quiz: ActiveQuizPayload, question: BankQuestion, letter: string) => {
    const choiceId = letterToServerId(question, letter);
    const res = await api.post<CheckResponse>(
      `/quizzes/${quiz.id}/questions/${question.serverId}/check/`,
      { choice_id: choiceId ?? "" },
    );
    return { correctId: serverIdToLetter(question, res.correct_id), explanation: res.explanation };
  },

  /** Correction serveur. Renvoie correctId + explication de chaque question (pour la revue). */
  submit: async (
    quiz: ActiveQuizPayload,
    answers: Record<string, string>,
    flaggedIds: string[],
    durationSeconds: number,
  ) => {
    const byId = new Map(quiz.questions.map((q) => [q.id, q]));
    const payload: Record<string, string> = {};
    for (const [qid, letter] of Object.entries(answers)) {
      const q = byId.get(qid);
      const serverChoice = q ? letterToServerId(q, letter) : undefined;
      if (q && serverChoice) payload[String(q.serverId)] = serverChoice;
    }
    const res = await api.post<SubmitResponse>(`/quizzes/${quiz.id}/submit/`, {
      answers: payload,
      duration_seconds: durationSeconds,
      flagged_question_ids: flaggedIds.map((id) => byId.get(id)?.serverId).filter(Boolean).map(String),
    });
    const corrections: Record<string, { correctId: string; explanation: string }> = {};
    for (const r of res.results) {
      const q = byId.get(String(r.question_id));
      if (q) corrections[q.id] = { correctId: serverIdToLetter(q, r.correct_id), explanation: r.explanation };
    }
    return { attemptId: res.attempt_id, scorePercent: res.score, corrections };
  },

  /** GET /api/quizzes/history/ (à brancher dans use-evaluation-history.ts) */
  history: () => api.get<unknown[]>("/quizzes/history/"),
};
