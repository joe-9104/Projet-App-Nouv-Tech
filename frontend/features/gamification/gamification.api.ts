import { NotIntegratedError } from "@/lib/api/errors";
import type { CompanionActionType } from "@/types/gamification";

/**
 * INTEGRATION PLACEHOLDER — System C Gamification, XP, Streaks, Badges & Companion.
 * Required endpoints:
 *   GET  /api/gamification/summary/       -> GamificationSnapshot
 *   POST /api/gamification/companion/act/ -> { action: CompanionActionType }
 *   GET  /api/gamification/badges/        -> BadgeDto[]
 */
export const gamificationApi = {
  available: false as const,

  async getSummary(): Promise<never> {
    throw new NotIntegratedError("Gamification & companion", "GET /api/gamification/summary/");
  },

  async performCompanionAction(_action: CompanionActionType): Promise<never> {
    throw new NotIntegratedError("Companion persistence", "POST /api/gamification/companion/act/");
  },
};

