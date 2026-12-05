"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/features/auth/auth-shell";
import { RedirectIfAuthenticated } from "@/features/auth/guards";
import { useAuth } from "@/features/auth/auth-provider";
import { PasswordInput } from "@/features/auth/password-fields";
import { GoogleSignInButton } from "@/features/auth/google-button";
import { loginSchema, type LoginValues } from "@/features/auth/schemas";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ApiError } from "@/lib/api/errors";
import { safeRedirect } from "@/lib/utils";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = safeRedirect(searchParams.get("next"), "/dashboard");
  const { login, sessionExpired } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    setServerError(null);
    try {
      const user = await login(values);
      toast.success(`Welcome back${user.first_name ? `, ${user.first_name}` : ""}`);
      router.replace(nextUrl);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError("Unable to sign in right now. Please try again.");
      }
    }
  }

  return (
    <RedirectIfAuthenticated to={nextUrl}>
      <AuthShell
        title="Sign in to Athenia"
        subtitle="Continue with your university courses, grounded AI workspace, and personal study plan."
        footer={
          <>
            New to Athenia?{" "}
            <Link href={`/register${nextUrl !== "/dashboard" ? `?next=${encodeURIComponent(nextUrl)}` : ""}`} className="font-medium text-fg underline decoration-gold underline-offset-4 hover:text-gold-ink">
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

          <GoogleSignInButton
            onSuccess={() => {
              toast.success("Signed in with Google");
              router.replace(nextUrl);
            }}
            onError={(msg) => setServerError(msg)}
          />

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <Field label="Email address" htmlFor="login-email" error={errors.email?.message}>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="clara.moreau@university.edu"
                leading={<Mail />}
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
            </Field>

            <Field
              label="Password"
              htmlFor="login-password"
              error={errors.password?.message}
              action={
                <Link href="/forgot-password" className="text-xs font-medium text-fg-2 transition-colors hover:text-fg">
                  Forgot password?
                </Link>
              }
            >
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="Enter your password"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
            </Field>

            <p className="text-xs leading-5 text-fg-3">
              Protected by an HTTP-only Django session cookie and CSRF verification.
            </p>

            <Button type="submit" variant="gold" size="lg" loading={isSubmitting} className="w-full font-semibold">
              Sign in
            </Button>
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
