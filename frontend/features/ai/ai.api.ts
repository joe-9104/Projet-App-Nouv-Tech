import { NotIntegratedError } from "@/lib/api/errors";

/**
 * INTEGRATION PLACEHOLDER — grounded answer generation.
 *
 * Real today:      POST /api/documents/search/ (see documents.api.ts → search)
 * Missing endpoint: POST /api/ai/chat/ { document_id, message, conversation_id? }
 *                   → { answer, citations: [{ page_start, page_end, section_title, chunk_id }] }
 */
export const aiApi = {
  available: false as const,
  chat: async (_input: { document_id: string; message: string }): Promise<never> => {
    throw new NotIntegratedError("AI answer generation", "POST /api/ai/chat/");
  },
  transform: async (_input: { document_id: string; action: "explain" | "summarize" | "simplify" | "notes"; passage: string }): Promise<never> => {
    throw new NotIntegratedError("AI study actions", "POST /api/ai/transform/");
  },
};
