import { api } from "@/lib/api/client";
import type { User, UserResponse } from "@/types/api";

export interface UpdateProfileInput {
  first_name: string;
  last_name: string;
  email: string;
}

export interface ChangePasswordInput {
  current_password: string;
  new_password: string;
}

export const profileApi = {
  updateAvailable: true as const,
  passwordChangeAvailable: true as const,

  async updateMe(input: UpdateProfileInput): Promise<User> {
    const res = await api.patch<UserResponse>("/auth/me/", input);
    return res.user;
  },

  async changePassword(input: ChangePasswordInput): Promise<{ detail: string }> {
    return api.post<{ detail: string }>("/auth/password/change/", input);
  },
};
