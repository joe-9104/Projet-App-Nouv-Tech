import { api } from "@/lib/api/client";
import { ApiError, NotIntegratedError } from "@/lib/api/errors";
import type {
  BadgeDto,
  CompanionActionType,
  CompanionState,
  GamificationSnapshot,
  StreakState,
  XpTransaction,
} from "@/types/gamification";

/**
 * Typed System C Gamification API boundary.
 *
 * Calls the real backend endpoints when implemented. If the server responds
 * with 404 or 501 (endpoint not yet deployed), translates to NotIntegratedError
 * so the UI displays an honest, graceful empty/unavailable state rather than
 * raw backend errors or fake progress.
 */
export const gamificationApi = {
  async getSummary(): Promise<GamificationSnapshot> {
    try {
      return await api.get<GamificationSnapshot>("/gamification/summary/");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
        throw new NotIntegratedError("Gamification summary", "GET /api/gamification/summary/");
      }
      throw err;
    }
  },

  async getHistory(): Promise<XpTransaction[]> {
    try {
      return await api.get<XpTransaction[]>("/gamification/history/");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
        throw new NotIntegratedError("XP transaction history", "GET /api/gamification/history/");
      }
      throw err;
    }
  },

  async getAchievements(): Promise<BadgeDto[]> {
    try {
      return await api.get<BadgeDto[]>("/gamification/achievements/");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
        throw new NotIntegratedError("Achievements", "GET /api/gamification/achievements/");
      }
      throw err;
    }
  },

  async getStreak(): Promise<StreakState> {
    try {
      return await api.get<StreakState>("/gamification/streak/");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
        throw new NotIntegratedError("Learning streak", "GET /api/gamification/streak/");
      }
      throw err;
    }
  },

  async getCompanion(): Promise<CompanionState> {
    try {
      return await api.get<CompanionState>("/gamification/companion/");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
        throw new NotIntegratedError("Virtual companion", "GET /api/gamification/companion/");
      }
      throw err;
    }
  },

  async performCompanionAction(action: CompanionActionType): Promise<{
    companion: CompanionState;
    message?: string;
  }> {
    try {
      return await api.post<{ companion: CompanionState; message?: string }>(
        "/gamification/companion/action/",
        { action },
      );
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
        throw new NotIntegratedError(
          "Companion persistence",
          "POST /api/gamification/companion/action/",
        );
      }
      throw err;
    }
  },
};
