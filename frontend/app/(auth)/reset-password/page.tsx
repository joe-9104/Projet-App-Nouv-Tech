"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound } from "lucide-react";
import { AuthShell } from "@/features/auth/auth-shell";
import { PasswordInput, PasswordStrength } from "@/features/auth/password-fields";
import { resetSchema, type ResetValues } from "@/features/auth/schemas";
import { passwordApi } from "@/features/auth/password.api";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { PreviewBadge } from "@/components/preview";
import { NotIntegratedError } from "@/lib/api/errors";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const hasValidTokenShape = token.length >= 6;
  const [integrationError, setIntegrationError] = useState<string | null>(null);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const passwordValue = watch("password");

  async function onSubmit(values: ResetValues) {
    setIntegrationError(null);
    try {
      await passwordApi.confirmReset({ token, password: values.password });
    } catch (err) {
      if (err instanceof NotIntegratedError) {
        setIntegrationError(err.message);
      } else {
        setIntegrationError("Unable to reset password.");
      }
    }
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Set a strong password to secure your Athenia workspace."
      footer={
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-fg hover:text-gold-ink">
          <ArrowLeft className="size-3.5" />
          Back to sign in
        </Link>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-lg border border-dashed border-gold-line bg-gold-tint/70 px-3.5 py-2.5 text-xs text-fg-2">
          <span>Backend endpoint pending (<code className="font-mono text-gold-ink">POST /api/auth/password-reset/confirm/</code>)</span>
          <PreviewBadge feature="passwordReset" />
        </div>

        {!hasValidTokenShape ? (
          <div className="space-y-4">
            <Alert tone="error" title="Missing or invalid recovery token">
              This password reset link is missing a valid <code className="font-mono">?token=</code> parameter or has expired. Request a fresh link to continue.
            </Alert>
            <Button asChild variant="secondary" size="lg" className="w-full">
              <Link href="/forgot-password">Request a new recovery link</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs text-fg-2">
              <KeyRound className="size-3.5 text-gold-ink" />
              <span>Recovery token detected:</span>
              <code className="truncate font-mono text-fg">{token}</code>
            </div>

            {integrationError && (
              <Alert tone="warning" title="Password was not changed">
                {integrationError}
              </Alert>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <div className="space-y-2">
                <Field label="New password" htmlFor="reset-password" error={errors.password?.message}>
                  <PasswordInput
                    id="reset-password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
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
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register("confirmPassword")}
                />
              </Field>

              <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
                Confirm new password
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
