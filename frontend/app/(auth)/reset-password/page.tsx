"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/features/auth/auth-shell";
import { PasswordInput, PasswordStrength } from "@/features/auth/password-fields";
import { resetSchema, type ResetValues } from "@/features/auth/schemas";
import { passwordApi } from "@/features/auth/password.api";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ApiError } from "@/lib/api/errors";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [tokenState, setTokenState] = useState<"checking" | "valid" | "invalid">(
    token.length >= 16 ? "checking" : "invalid",
  );
  const [tokenError, setTokenError] = useState<string | null>(
    token.length >= 16 ? null : "This password reset link is missing a valid token or has expired.",
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (token.length < 16) return;
    let active = true;
    passwordApi
      .validateToken(token)
      .then(() => {
        if (active) {
          setTokenState("valid");
          setTokenError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setTokenState("invalid");
        setTokenError(
          err instanceof ApiError
            ? err.message
            : "This password reset link is invalid or has expired.",
        );
      });
    return () => {
      active = false;
    };
  }, [token]);

  const {
    register,
    watch,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const passwordValue = watch("password");

  async function onSubmit(values: ResetValues) {
    setSubmitError(null);
    try {
      await passwordApi.confirmReset({ token, password: values.password });
      setCompleted(true);
      toast.success("Password reset successfully — you can now sign in.");
      setTimeout(() => {
        router.replace("/login");
      }, 1500);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors.password?.[0]) {
          setError("password", { message: err.fieldErrors.password.join(" ") });
        }
        setSubmitError(err.message);
      } else {
        setSubmitError("Unable to reset your password right now. Please try again.");
      }
    }
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Set a strong password to secure your account."
      footer={
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-fg hover:text-gold-ink">
          <ArrowLeft className="size-3.5" />
          Back to sign in
        </Link>
      }
    >
      <div className="space-y-5">
        {tokenState === "checking" ? (
          <div className="flex items-center justify-center gap-2.5 rounded-lg border border-line bg-surface py-8 text-sm text-fg-2">
            <Loader2 className="size-4 animate-spin text-gold-ink" />
            <span>Verifying your recovery link...</span>
          </div>
        ) : tokenState === "invalid" ? (
          <div className="space-y-4">
            <Alert tone="error" title="Invalid or expired recovery link">
              {tokenError ?? "This password reset link is invalid or has expired. Request a fresh link to continue."}
            </Alert>
            <Button asChild variant="secondary" size="lg" className="w-full">
              <Link href="/forgot-password">Request a new recovery link</Link>
            </Button>
          </div>
        ) : completed ? (
          <div className="space-y-4">
            <Alert tone="success" title="Password updated">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                <span>Your password has been reset. Redirecting you to sign in...</span>
              </div>
            </Alert>
            <Button asChild variant="gold" size="lg" className="w-full font-semibold">
              <Link href="/login">Continue to sign in</Link>
            </Button>
          </div>
        ) : (
          <>
            {submitError && (
              <Alert tone="error" title="Could not reset password">
                {submitError}
              </Alert>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <div className="space-y-2">
                <Field label="New password" htmlFor="reset-password" error={errors.password?.message}>
                  <PasswordInput
                    id="reset-password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    className="h-11"
                    aria-invalid={Boolean(errors.password)}
                    {...register("password")}
                  />
                </Field>
                <PasswordStrength value={passwordValue} />
              </div>

              <Field label="Confirm new password" htmlFor="reset-confirm" error={errors.confirmPassword?.message}>
                <PasswordInput
                  id="reset-confirm"
                  autoComplete="new-password"
                  placeholder="Repeat your new password"
                  className="h-11"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register("confirmPassword")}
                />
              </Field>

              <Button type="submit" variant="gold" size="lg" loading={isSubmitting} className="w-full rounded-lg font-semibold">
                {isSubmitting ? "Updating password..." : "Confirm new password"}
              </Button>
            </form>
          </>
        )}
      </div>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordContent />
    </Suspense>
  );
}
