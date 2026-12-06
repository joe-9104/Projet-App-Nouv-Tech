import { NotIntegratedError } from "@/lib/api/errors";

/**
 * INTEGRATION PLACEHOLDER — quizzes.
 * Required: POST /api/quizzes/generate/, POST /api/quizzes/<id>/submit/, GET /api/quizzes/<id>/results/
 */
export const quizzesApi = {
  available: false as const,
  generate: async (_input: {
    course_id?: string;
    document_id?: string;
    concept_ids?: string[];
    count: number;
    difficulty: string;
    types: string[];
  }): Promise<never> => {
    throw new NotIntegratedError("Quiz generation", "POST /api/quizzes/generate/");
  },
  submit: async (_quizId: string, _answers: Record<string, string>): Promise<never> => {
    throw new NotIntegratedError("Quiz submission", "POST /api/quizzes/<id>/submit/");
  },
  history: async (): Promise<never> => {
    throw new NotIntegratedError("Evaluation history", "GET /api/quizzes/history/");
  },
};
