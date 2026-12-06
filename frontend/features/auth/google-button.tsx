"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { GOOGLE_CLIENT_ID } from "@/config/env";
import { cn } from "@/lib/utils";
import { useAuth } from "./auth-provider";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: { client_id: string; callback: (res: { credential?: string }) => void }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px] shrink-0" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.89c2.28-2.1 3.53-5.19 3.53-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.89-3a7.17 7.17 0 0 1-10.67-3.77H1.35v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.38 14.32a7.21 7.21 0 0 1 0-4.64V6.59H1.35a12 12 0 0 0 0 10.82l4.03-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.35 6.59l4.03 3.09A7.15 7.15 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

/**
 * Renders Google Identity Services when NEXT_PUBLIC_GOOGLE_CLIENT_ID is set,
 * or a refined Google OAuth button wired to inform the user when the local
 * OAuth client ID has not been configured yet.
 */
export function GoogleSignInButton({
  onSuccess,
  onError,
  mode = "signin",
  disabled = false,
}: {
  onSuccess: () => void;
  onError: (msg: string) => void;
  mode?: "signin" | "signup";
  disabled?: boolean;
}) {
  const { loginWithGoogle } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    const scriptId = "google-gsi-client";
    const init = () => {
      if (!window.google || !containerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response.credential) {
            onError("No Google credential was returned.");
            return;
          }
          setLoading(true);
          try {
            await loginWithGoogle(response.credential);
            onSuccess();
          } catch (err) {
            onError(err instanceof Error ? err.message : "Google sign-in failed.");
          } finally {
            setLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: "outline",
        size: "large",
        width: 384,
        text: mode === "signup" ? "signup_with" : "continue_with",
      });
      setReady(true);
    };

    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existing) {
      init();
      return;
    }
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = init;
    script.onerror = () => onError("Google Sign-In could not be loaded. Check your connection or sign in with email.");
    document.head.appendChild(script);
  }, [loginWithGoogle, onError, onSuccess, mode]);

  const isDisabled = disabled || loading;

  return (
    <div className="space-y-4">
      {GOOGLE_CLIENT_ID ? (
        <div
          className={cn(
            "relative flex min-h-11 items-center justify-center rounded-lg transition-opacity duration-200",
            isDisabled && "pointer-events-none opacity-60",
          )}
          aria-busy={loading || undefined}
        >
          {loading ? (
            <div className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg shadow-[0_1px_2px_rgb(17_18_20/0.03)]">
              <Loader2 className="size-4 animate-spin text-fg-2" aria-hidden />
              <span>Connecting with Google…</span>
            </div>
          ) : (
            <div ref={containerRef} className={ready ? "min-h-11" : "skeleton h-11 w-full rounded-lg"} />
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={isDisabled}
          aria-busy={loading || undefined}
          onClick={() =>
            toast.info("Google OAuth client ID not configured", {
              description: "Set NEXT_PUBLIC_GOOGLE_CLIENT_ID to enable one-click Google sign-in, or continue with email below.",
            })
          }
          className={cn(
            "flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-fg shadow-[0_1px_2px_rgb(17_18_20/0.03)]",
            "transition-[background-color,border-color,box-shadow,transform] duration-200 ease-out",
            "hover:border-[#d2d2ce] hover:bg-[#F7F7F5] active:scale-[0.99]",
            "focus-visible:border-gold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-gold/20",
            "disabled:pointer-events-none disabled:opacity-50",
          )}
        >
          {loading ? <Loader2 className="size-4 animate-spin text-fg-2" aria-hidden /> : <GoogleGlyph />}
          <span>
            {loading
              ? "Connecting with Google…"
              : mode === "signup"
                ? "Sign up with Google"
                : "Continue with Google"}
          </span>
        </button>
      )}
      <div className="relative flex items-center py-0.5">
        <div className="grow border-t border-line" />
        <span className="mx-3.5 shrink-0 text-[12px] text-fg-3">or continue with email</span>
        <div className="grow border-t border-line" />
      </div>
    </div>
  );
}
