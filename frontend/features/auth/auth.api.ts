import { api, resetCsrf } from "@/lib/api/client";
import type { User, UserResponse } from "@/types/api";

export interface RegisterInput {
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
}

export const authApi = {
  /** GET /api/auth/me/ — resolves to null when there is no valid session. */
  async me(): Promise<User | null> {
    try {
      const res = await api.get<UserResponse>("/auth/me/", { silentAuth: true });
      return res.user;
    } catch (e) {
      if (e && typeof e === "object" && "isUnauthorized" in e && (e as { isUnauthorized: boolean }).isUnauthorized) return null;
      throw e;
    }
  },

  /** POST /api/auth/login/ — session cookie is set by the backend. */
  async login(input: { email: string; password: string }): Promise<User> {
    const res = await api.post<UserResponse>("/auth/login/", input, { silentAuth: true });
    return res.user;
  },

  /** POST /api/auth/register/ — also creates the session. */
  async register(input: RegisterInput): Promise<User> {
    const res = await api.post<UserResponse>("/auth/register/", input, { silentAuth: true });
    return res.user;
  },

  /** POST /api/auth/google/ — body `{ credential }` (Google ID token). */
  async google(credential: string): Promise<User> {
    const res = await api.post<UserResponse>("/auth/google/", { credential }, { silentAuth: true });
    return res.user;
  },

  /** POST /api/auth/logout/ */
  async logout(): Promise<void> {
    await api.post("/auth/logout/", undefined, { silentAuth: true });
    resetCsrf();
  },
};
