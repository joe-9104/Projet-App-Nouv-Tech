import { NotIntegratedError } from "@/lib/api/errors";

/** INTEGRATION PLACEHOLDER — Required: GET /api/recommendations/ */
export const recommendationsApi = {
  available: false as const,
  list: async (): Promise<never> => {
    throw new NotIntegratedError("Study recommendations", "GET /api/recommendations/");
  },
};
