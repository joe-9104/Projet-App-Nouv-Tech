"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Mail } from "lucide-react";
import { AuthShell } from "@/features/auth/auth-shell";
import { forgotSchema, type ForgotValues } from "@/features/auth/schemas";
import { passwordApi } from "@/features/auth/password.api";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { PreviewBadge } from "@/components/preview";
import { NotIntegratedError } from "@/lib/api/errors";

export default function ForgotPasswordPage() {
  const [integrationNotice, setIntegrationNotice] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotValues) {
    setIntegrationNotice(null);
    setSubmittedEmail(values.email);
    try {
      await passwordApi.requestReset({ email: values.email });
    } catch (err) {
      if (err instanceof NotIntegratedError) {
        setIntegrationNotice(err.message);
      } else {
        setIntegrationNotice("Password recovery could not be completed.");
      }
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email address associated with your Athenia account to request a recovery link."
      footer={
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-fg hover:text-gold-ink">
          <ArrowLeft className="size-3.5" />
          Back to sign in
        </Link>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-lg border border-dashed border-gold-line bg-gold-tint/70 px-3.5 py-2.5 text-xs text-fg-2">
          <span>Backend endpoint pending (<code className="font-mono text-gold-ink">POST /api/auth/password-reset/</code>)</span>
          <PreviewBadge feature="passwordReset" />
        </div>

        {integrationNotice && (
          <Alert tone="warning" title="Email dispatch not yet connected">
            <p>{integrationNotice}</p>
            {submittedEmail && (
              <p className="mt-1.5 text-xs">
                No email was sent to <span className="font-mono">{submittedEmail}</span>. Once the Django password-reset endpoint is enabled, this form will dispatch recovery tokens automatically. You can also inspect the{" "}
                <Link href="/reset-password?token=demo-token" className="font-medium underline">
                  reset confirmation screen
                </Link>
                .
              </p>
            )}
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Field label="Account email" htmlFor="forgot-email" error={errors.email?.message}>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder="clara.moreau@university.edu"
              leading={<Mail />}
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
          </Field>

          <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">
            Request recovery link
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
