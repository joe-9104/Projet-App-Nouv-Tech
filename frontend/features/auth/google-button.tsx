"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { GOOGLE_CLIENT_ID } from "@/config/env";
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
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden>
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
 * or a clean front-only placeholder slot so OAuth holds its layout place on
 * /login and /register until OAuth credentials are enabled.
 */
export function GoogleSignInButton({
  onSuccess,
  onError,
  mode = "signin",
}: {
  onSuccess: () => void;
  onError: (msg: string) => void;
  mode?: "signin" | "signup";
}) {
  const { loginWithGoogle } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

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
          try {
            await loginWithGoogle(response.credential);
            onSuccess();
          } catch (err) {
            onError(err instanceof Error ? err.message : "Google sign-in failed.");
          }
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: "outline",
        size: "large",
        width: 360,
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

  return (
    <div className="space-y-4">
      {GOOGLE_CLIENT_ID ? (
        <div className="flex justify-center">
          <div ref={containerRef} className={ready ? "min-h-10" : "skeleton h-10 w-full"} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() =>
            toast.info("Google OAuth is reserved for later integration", {
              description: "Use email & password below for now. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID when ready.",
            })
          }
          className="flex h-10 w-full items-center justify-between rounded-md border border-line bg-surface px-3.5 text-sm font-medium text-fg shadow-xs transition-colors hover:border-[#d2d2ce] hover:bg-canvas"
        >
          <span className="inline-flex items-center gap-2.5">
            <GoogleGlyph />
            <span>{mode === "signup" ? "Sign up with Google" : "Continue with Google"}</span>
          </span>
          <span className="rounded-full border border-dashed border-gold-line bg-gold-tint px-2 py-0.5 font-mono text-[10px] font-medium text-gold-ink">
            Soon
          </span>
        </button>
      )}
      <div className="relative flex items-center py-1">
        <div className="grow border-t border-line" />
        <span className="mx-3 shrink-0 text-xs text-fg-3">or continue with email</span>
        <div className="grow border-t border-line" />
      </div>
    </div>
  );
}
