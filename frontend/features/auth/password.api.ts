import { api } from "@/lib/api/client";

export const passwordApi = {
  available: true as const,

  requestReset: (input: { email: string }) =>
    api.post<{ detail: string }>("/auth/password-reset/", input, { silentAuth: true }),

  validateToken: (token: string) =>
    api.get<{ valid: boolean }>("/auth/password-reset/validate/", {
      params: { token },
      silentAuth: true,
    }),

  confirmReset: (input: { token: string; password: string }) =>
    api.post<{ detail: string }>("/auth/password-reset/confirm/", input, { silentAuth: true }),
};
