"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { AuthShell } from "@/features/auth/auth-shell";
import { RedirectIfAuthenticated } from "@/features/auth/guards";
import { isAdminUser, useAuth } from "@/features/auth/auth-provider";
import { PasswordInput } from "@/features/auth/password-fields";
import { GoogleSignInButton } from "@/features/auth/google-button";
import { LoginOwlMascot, type LoginOwlMood } from "@/features/auth/login-owl-mascot";
import { loginSchema, type LoginValues } from "@/features/auth/schemas";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ApiError } from "@/lib/api/errors";
import { safeRedirect } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const hasExplicitNext = Boolean(rawNext);
  const nextUrl = safeRedirect(rawNext, "/dashboard");
  const { login, sessionExpired } = useAuth();

  const [serverError, setServerError] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<"none" | "email" | "password">("none");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [lookRatio, setLookRatio] = useState(0.5);
  const [typingPulse, setTypingPulse] = useState(0);
  const [authSucceeded, setAuthSucceeded] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const emailField = register("email");
  const passwordField = register("password");

  const owlMood: LoginOwlMood = authSucceeded
    ? "success"
    : isSubmitting
      ? "submitting"
      : focusedField === "password"
        ? passwordVisible
          ? "peek"
          : "password"
        : focusedField === "email"
          ? "email"
          : serverError || Boolean(errors.email) || Boolean(errors.password)
            ? "error"
            : "idle";

  async function onSubmit(values: LoginValues) {
    setServerError(null);
    try {
      const user = await login(values);
      setAuthSucceeded(true);
      toast.success(`Welcome back${user.first_name ? `, ${user.first_name}` : ""}`);
      const target = hasExplicitNext && nextUrl !== "/dashboard"
        ? nextUrl
        : isAdminUser(user)
          ? "/admin"
          : "/dashboard";
      router.replace(target);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError("Unable to sign in right now. Please try again.");
      }
    }
  }

  return (
    <RedirectIfAuthenticated to={hasExplicitNext ? nextUrl : undefined}>
      <AuthShell
        title="Sign in to Athenia"
        subtitle="Continue with your university courses, grounded AI workspace, and personal study plan."
        headerVisual={
          <LoginOwlMascot
            mood={owlMood}
            lookRatio={lookRatio}
            typingPulse={typingPulse}
          />
        }
        footer={
          <>
            New to Athenia?{" "}
            <Link
              href={`/register${nextUrl !== "/dashboard" ? `?next=${encodeURIComponent(nextUrl)}` : ""}`}
              className="font-medium text-fg underline decoration-gold/80 underline-offset-4 transition-colors hover:decoration-gold hover:text-gold-ink"
            >
              Create your account
            </Link>
          </>
        }
      >
        <div className="space-y-5">
          {sessionExpired && !serverError && (
            <Alert tone="warning" title="Session expired">
              Sign in again to resume where you left off.
            </Alert>
          )}
          {serverError && <Alert tone="error">{serverError}</Alert>}

          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.08, ease: EASE }}
          >
            <GoogleSignInButton
              disabled={isSubmitting}
              onSuccess={() => {
                setAuthSucceeded(true);
                toast.success("Signed in with Google");
                router.replace(nextUrl);
              }}
              onError={(msg) => setServerError(msg)}
            />
          </motion.div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.13, ease: EASE }}
            >
              <Field label="Email address" htmlFor="login-email" error={errors.email?.message}>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="clara.moreau@university.edu"
                  leading={<Mail />}
                  className="h-11"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "login-email-error" : undefined}
                  {...emailField}
                  onFocus={(e) => {
                    setFocusedField("email");
                    const len = e.currentTarget.value.length;
                    setLookRatio(len === 0 ? 0.2 : Math.min(1, len / 28));
                  }}
                  onBlur={(e) => {
                    emailField.onBlur(e);
                    setFocusedField((prev) => (prev === "email" ? "none" : prev));
                  }}
                  onChange={(e) => {
                    emailField.onChange(e);
                    const val = e.currentTarget.value;
                    const caret = e.currentTarget.selectionStart ?? val.length;
                    setLookRatio(Math.min(1, Math.max(0.08, caret / 28)));
                    setTypingPulse((n) => n + 1);
                  }}
                />
              </Field>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.17, ease: EASE }}
            >
              <Field
                label="Password"
                htmlFor="login-password"
                error={errors.password?.message}
                action={
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-fg-2 underline-offset-4 transition-colors hover:text-fg hover:underline"
                  >
                    Forgot password?
                  </Link>
                }
              >
                <PasswordInput
                  id="login-password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="h-11"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "login-password-error" : undefined}
                  onVisibilityChange={(visible) => setPasswordVisible(visible)}
                  {...passwordField}
                  onFocus={() => setFocusedField("password")}
                  onBlur={(e) => {
                    passwordField.onBlur(e);
                    setFocusedField((prev) => (prev === "password" ? "none" : prev));
                  }}
                />
              </Field>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.21, ease: EASE }}
              className="space-y-3 pt-1"
            >
              <Button
                type="submit"
                variant="gold"
                size="lg"
                loading={isSubmitting}
                className="w-full rounded-lg font-semibold tracking-[-0.005em] transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-[0.5px] hover:bg-[#f9c331] hover:shadow-[0_6px_18px_-6px_rgb(245_185_27/0.55),0_0_0_3px_rgb(245_185_27/0.16)] active:translate-y-0"
              >
                {isSubmitting ? "Signing in..." : "Sign in"}
              </Button>

              <p className="text-center text-[11.5px] leading-5 text-fg-3">
                Protected by an HTTP-only Django session cookie and CSRF verification.
              </p>
            </motion.div>
          </form>
        </div>
      </AuthShell>
    </RedirectIfAuthenticated>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
