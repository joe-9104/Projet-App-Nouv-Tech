"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { AuthShell } from "@/features/auth/auth-shell";
import { forgotSchema, type ForgotValues } from "@/features/auth/schemas";
import { passwordApi } from "@/features/auth/password.api";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ApiError } from "@/lib/api/errors";

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sentDetail, setSentDetail] = useState<string | null>(null);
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
    setServerError(null);
    setSentDetail(null);
    try {
      const res = await passwordApi.requestReset({ email: values.email });
      setSubmittedEmail(values.email);
      setSentDetail(res.detail);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError("Unable to send a password reset email right now. Please try again.");
      }
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email address associated with your account and we will send a time-limited recovery link."
      footer={
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-fg hover:text-gold-ink">
          <ArrowLeft className="size-3.5" />
          Back to sign in
        </Link>
      }
    >
      <div className="space-y-5">
        {serverError && (
          <Alert tone="error" title="Could not send recovery email">
            {serverError}
          </Alert>
        )}

        {sentDetail ? (
          <div className="space-y-4">
            <Alert tone="success" title="Check your inbox">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                <div>
                  <p>{sentDetail}</p>
                  {submittedEmail && (
                    <p className="mt-1.5 text-xs text-fg-2">
                      Requested for <span className="font-mono font-medium text-fg">{submittedEmail}</span>. The link expires in 30 minutes and can only be used once.
                    </p>
                  )}
                </div>
              </div>
            </Alert>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={() => {
                setSentDetail(null);
                setServerError(null);
              }}
            >
              Send to a different email
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <Field label="Account email" htmlFor="forgot-email" error={errors.email?.message}>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="you@university.edu"
                leading={<Mail />}
                className="h-11"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
            </Field>

            <Button type="submit" variant="gold" size="lg" loading={isSubmitting} className="w-full rounded-lg font-semibold">
              {isSubmitting ? "Sending recovery link..." : "Send recovery link"}
            </Button>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
