"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { useAuth } from "./auth-provider";

function ShellSkeleton() {
  return (
    <div className="flex h-dvh bg-canvas" aria-busy="true" aria-label="Loading your workspace">
      <div className="hidden w-[248px] shrink-0 bg-ink lg:block" />
      <div className="flex-1 p-8">
        <Skeleton className="mb-6 h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="mt-6 h-64" />
      </div>
    </div>
  );
}

/** Client-side guard: verifies the session via GET /api/auth/me/ and redirects when absent/expired. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, error, refetch } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      const search = typeof window !== "undefined" ? window.location.search : "";
      router.replace(`/login?next=${encodeURIComponent(pathname + search)}`);
    }
  }, [status, router, pathname]);

  if (status === "loading" || status === "unauthenticated") return <ShellSkeleton />;

  if (status === "error") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas p-6">
        <Wordmark className="mb-8" />
        <ErrorState
          title="We can’t reach Athenia"
          description={(error as Error | null)?.message || "The server isn’t responding. Check that the backend is running, then try again."}
          onRetry={refetch}
        />
        <Button variant="ghost" size="sm" onClick={() => router.replace("/login")}>
          Go to sign in
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}

/** For /login & /register: bounce already-signed-in users to the app. */
export function RedirectIfAuthenticated({ children, to = "/dashboard" }: { children: ReactNode; to?: string }) {
  const { status } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (status === "authenticated") router.replace(to);
  }, [status, router, to]);
  return <>{children}</>;
}
