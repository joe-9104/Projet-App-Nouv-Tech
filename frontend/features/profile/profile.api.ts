import { NotIntegratedError } from "@/lib/api/errors";

export interface UpdateProfileInput {
  first_name: string;
  last_name: string;
  email: string;
}

export interface ChangePasswordInput {
  current_password: string;
  new_password: string;
}

/**
 * INTEGRATION PLACEHOLDER — Account Profile Mutation & Password Change.
 * The Django backend exposes read-only `GET /api/auth/me/`.
 * Required endpoints:
 *   PATCH /api/auth/me/             { first_name?, last_name?, email? } -> { user }
 *   POST  /api/auth/password/change/ { current_password, new_password } -> { detail }
 */
export const profileApi = {
  updateAvailable: false as const,
  passwordChangeAvailable: false as const,

  async updateMe(_input: UpdateProfileInput): Promise<never> {
    throw new NotIntegratedError("Account profile editing", "PATCH /api/auth/me/");
  },

  async changePassword(_input: ChangePasswordInput): Promise<never> {
    throw new NotIntegratedError("Password change", "POST /api/auth/password/change/");
  },
};

