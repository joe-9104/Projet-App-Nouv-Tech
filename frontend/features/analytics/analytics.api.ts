import { NotIntegratedError } from "@/lib/api/errors";

/**
 * INTEGRATION PLACEHOLDER — learner model.
 * Required: GET /api/analytics/concepts/, /mastery-history/, /knowledge-graph/
 * Contract notes: `accuracy` must be null (not 0) when observations < 3, and
 * confidence must be reported separately from mastery.
 */
export const analyticsApi = {
  available: false as const,
  concepts: async (): Promise<never> => {
    throw new NotIntegratedError("Concept mastery", "GET /api/analytics/concepts/");
  },
  masteryHistory: async (): Promise<never> => {
    throw new NotIntegratedError("Mastery history", "GET /api/analytics/mastery-history/");
  },
  knowledgeGraph: async (): Promise<never> => {
    throw new NotIntegratedError("Knowledge graph", "GET /api/analytics/knowledge-graph/");
  },
};
