import { INTEGRATION } from "@/config/integration";
import { NotIntegratedError } from "@/lib/api/errors";

/**
 * INTEGRATION PLACEHOLDER — the backend has no course endpoints.
 * Required: GET/POST /api/courses/ and a course FK on documents.
 */
const required = INTEGRATION.courses.endpoints.join(", ");

export const coursesApi = {
  available: false as const,
  list: async (): Promise<never> => {
    throw new NotIntegratedError("Courses", required);
  },
  create: async (_input: { code: string; title: string }): Promise<never> => {
    throw new NotIntegratedError("Creating courses", "POST /api/courses/");
  },
};
