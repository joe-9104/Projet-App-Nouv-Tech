import { NotIntegratedError } from "@/lib/api/errors";

/**
 * INTEGRATION PLACEHOLDER — System B Saved Course Summaries.
 * Required endpoints:
 *   GET    /api/summaries/?document_id=&course_id= -> CourseSummaryDto[]
 *   POST   /api/summaries/                         -> CourseSummaryDto
 *   DELETE /api/summaries/<id>/                    -> 204
 */
export const summariesApi = {
  available: false as const,

  async list(): Promise<never> {
    throw new NotIntegratedError("Saved course summaries", "GET /api/summaries/");
  },

  async create(_input: { document_id: string; title: string; content: string; source_pages: number[] }): Promise<never> {
    throw new NotIntegratedError("Persistent summary storage", "POST /api/summaries/");
  },

  async remove(_id: string): Promise<never> {
    throw new NotIntegratedError("Summary deletion", "DELETE /api/summaries/<id>/");
  },
};

