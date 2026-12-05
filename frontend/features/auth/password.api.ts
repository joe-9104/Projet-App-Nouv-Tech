import { NotIntegratedError } from "@/lib/api/errors";

/**
 * INTEGRATION PLACEHOLDER — password recovery.
 * The Django backend has no password-reset endpoints. Required:
 *   POST /api/auth/password-reset/          { email }
 *   POST /api/auth/password-reset/confirm/  { token, password }
 *   (and optionally GET /api/auth/password-reset/validate/?token=… for token validation)
 */
export const passwordApi = {
  available: false as const,
  requestReset: async (_input: { email: string }): Promise<never> => {
    throw new NotIntegratedError("Password recovery", "POST /api/auth/password-reset/");
  },
  confirmReset: async (_input: { token: string; password: string }): Promise<never> => {
    throw new NotIntegratedError("Password reset", "POST /api/auth/password-reset/confirm/");
  },
};
