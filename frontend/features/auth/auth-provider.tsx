"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { UNAUTHORIZED_EVENT } from "@/lib/api/client";
import { authApi, type RegisterInput } from "./auth.api";
import type { User } from "@/types/api";

export const ME_KEY = ["auth", "me"] as const;

export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  error: Error | null;
  /** True once a previously valid session has been rejected by the backend. */
  sessionExpired: boolean;
  login: (input: { email: string; password: string }) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  loginWithGoogle: (credential: string) => Promise<User>;
  logout: () => Promise<void>;
  refetch: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const expired = useRef(false);

  const query = useQuery({
    queryKey: ME_KEY,
    queryFn: authApi.me,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const user = query.data ?? null;
  const status: AuthStatus = query.isPending ? "loading" : query.isError ? "error" : user ? "authenticated" : "unauthenticated";

  // Any 401/403 from an authenticated call ⇒ the session is gone.
  useEffect(() => {
    const onUnauthorized = () => {
      if (qc.getQueryData(ME_KEY)) {
        expired.current = true;
        qc.setQueryData(ME_KEY, null);
        toast.error("Your session has expired", { description: "Please sign in again to continue.", id: "session-expired" });
      }
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [qc]);

  const establish = useCallback(
    (u: User) => {
      expired.current = false;
      qc.setQueryData(ME_KEY, u);
      return u;
    },
    [qc],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      error: query.error,
      sessionExpired: expired.current,
      login: async (input) => establish(await authApi.login(input)),
      register: async (input) => establish(await authApi.register(input)),
      loginWithGoogle: async (credential) => establish(await authApi.google(credential)),
      logout: async () => {
        try {
          await authApi.logout();
        } catch {
          // Proceed with local cleanup and redirect even if the session was already invalidated
        } finally {
          await qc.cancelQueries();
          qc.clear();
          qc.setQueryData(ME_KEY, null);
          try {
            window.sessionStorage.removeItem("athenia.quiz.activeSession.v1");
            window.localStorage.removeItem("athenia.quiz.completedAttempts.v1");
            window.localStorage.removeItem("athenia.quiz.studyPlanConcepts.v1");
          } catch {
            // ignore storage errors
          }
          if (typeof window !== "undefined") {
            window.location.replace("/login");
          }
        }
      },
      refetch: () => void query.refetch(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, status, query.error, establish, qc],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}

export function displayName(user: User | null) {
  if (!user) return "";
  const full = `${user.first_name} ${user.last_name}`.trim();
  return full || user.email.split("@")[0];
}

export function isAdminUser(user: User | null | undefined): boolean {
  return Boolean(user && (user.is_staff || user.is_superuser));
}
