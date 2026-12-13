import { api } from "@/lib/api/client";
import { ApiError, NotIntegratedError } from "@/lib/api/errors";
import type {
  FocusModeKind,
  FocusObjectiveCategory,
  FocusSessionRecord,
} from "@/lib/focus/focus-types";

export interface CompleteFocusPayload {
  client_session_id: string;
  mode: FocusModeKind;
  category: FocusObjectiveCategory;
  subject: string;
  chapter: string;
  objective: string;
  document_id?: string;
  planned_minutes: number;
  actual_minutes: number;
  started_at: string;
  completed_at: string;
}

export interface CompleteFocusResponse {
  session: FocusSessionRecord;
  xp_awarded: number | null;
  duplicate?: boolean;
}

/**
 * Typed Focus Mode backend integration boundary.
 *
 * Calls the real backend focus endpoints when deployed. If the server responds
 * with 404 or 501, translates cleanly to NotIntegratedError so the UI stays
 * honest (never fabricates server XP or pretends persistence succeeded).
 */
export const focusApi = {
  async listSessions(): Promise<FocusSessionRecord[]> {
    try {
      const res = await api.get<FocusSessionRecord[] | { results?: FocusSessionRecord[] }>(
        "/focus/sessions/",
      );
      if (Array.isArray(res)) return res;
      return Array.isArray(res?.results) ? res.results : [];
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
        throw new NotIntegratedError("Focus session history", "GET /api/focus/sessions/");
      }
      throw err;
    }
  },

  async completeSession(payload: CompleteFocusPayload): Promise<CompleteFocusResponse> {
    try {
      return await api.post<CompleteFocusResponse>("/focus/sessions/complete/", payload);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
        throw new NotIntegratedError(
          "Focus session completion & XP",
          "POST /api/focus/sessions/complete/",
        );
      }
      throw err;
    }
  },
};
