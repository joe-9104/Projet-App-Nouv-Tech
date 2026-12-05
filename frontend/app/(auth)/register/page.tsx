"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, Mail, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/features/auth/auth-shell";
import { RedirectIfAuthenticated } from "@/features/auth/guards";
import { useAuth } from "@/features/auth/auth-provider";
import { PasswordInput, PasswordStrength } from "@/features/auth/password-fields";
import { GoogleSignInButton } from "@/features/auth/google-button";
import { registerSchema, splitName, type RegisterValues } from "@/features/auth/schemas";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { Alert } from "@/components/ui/alert";
import { ApiError } from "@/lib/api/errors";
import { safeRedirect } from "@/lib/utils";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = safeRedirect(searchParams.get("next"), "/dashboard");
  const { register: registerAccount } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    watch,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", birthDate: "", password: "", confirmPassword: "", terms: false },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const passwordValue = watch("password");

  async function onSubmit(values: RegisterValues) {
    setServerError(null);
    const { first_name, last_name } = splitName(values.fullName);
    try {
      const user = await registerAccount({
        email: values.email,
        password: values.password,
        first_name,
        last_name,
      });
      // Persist birth date locally on the frontend until the Django user model includes birth_date
      try {
        const raw = window.localStorage.getItem("athenia.preferences.v1");
        const existing = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        window.localStorage.setItem(
          "athenia.preferences.v1",
          JSON.stringify({ ...existing, birthDate: values.birthDate }),
        );
      } catch {
        // ignore storage errors
      }
      toast.success(`Account created — welcome${user.first_name ? `, ${user.first_name}` : ""}!`);
      router.replace(nextUrl);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors.email?.[0]) setError("email", { message: err.fieldErrors.email[0] });
        if (err.fieldErrors.password?.[0]) setError("password", { message: err.fieldErrors.password.join(" ") });
        if (err.fieldErrors.first_name?.[0]) setError("fullName", { message: err.fieldErrors.first_name[0] });
        setServerError(err.message);
      } else {
        setServerError("Unable to create your account right now. Please try again.");
      }
    }
  }

  return (
    <RedirectIfAuthenticated to={nextUrl}>
      <AuthShell
        title="Create your Athenia account"
        subtitle="Import your university courses and build a calibrated, source-grounded learning workspace."
        footer={
          <>
            Already have an account?{" "}
            <Link href={`/login${nextUrl !== "/dashboard" ? `?next=${encodeURIComponent(nextUrl)}` : ""}`} className="font-medium text-fg underline decoration-gold underline-offset-4 hover:text-gold-ink">
              Sign in
            </Link>
          </>
        }
      >
        <div className="space-y-5">
          {serverError && <Alert tone="error">{serverError}</Alert>}

          <GoogleSignInButton
            mode="signup"
            onSuccess={() => {
              toast.success("Signed in with Google");
              router.replace(nextUrl);
            }}
            onError={(msg) => setServerError(msg)}
          />

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <Field label="Full name" htmlFor="reg-name" error={errors.fullName?.message}>
              <Input
                id="reg-name"
                autoComplete="name"
                placeholder="Clara Moreau"
                leading={<UserIcon />}
                aria-invalid={Boolean(errors.fullName)}
                {...register("fullName")}
              />
            </Field>

            <Field label="University or personal email" htmlFor="reg-email" error={errors.email?.message}>
              <Input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="clara.moreau@university.edu"
                leading={<Mail />}
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
            </Field>

            <Field
              label="Date of birth"
              htmlFor="reg-birthdate"
              error={errors.birthDate?.message}
            >
              <Input
                id="reg-birthdate"
                type="date"
                autoComplete="bday"
                max={new Date().toISOString().slice(0, 10)}
                leading={<Calendar />}
                aria-invalid={Boolean(errors.birthDate)}
                {...register("birthDate")}
              />
            </Field>

            <div className="space-y-2">
              <Field label="Password" htmlFor="reg-password" error={errors.password?.message}>
                <PasswordInput
                  id="reg-password"
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  aria-invalid={Boolean(errors.password)}
                  {...register("password")}
                />
              </Field>
              <PasswordStrength value={passwordValue} />
            </div>

            <Field label="Confirm password" htmlFor="reg-confirm" error={errors.confirmPassword?.message}>
              <PasswordInput
                id="reg-confirm"
                autoComplete="new-password"
                placeholder="Repeat your password"
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register("confirmPassword")}
              />
            </Field>

            <div className="space-y-1.5 pt-1">
              <Controller
                control={control}
                name="terms"
                render={({ field }) => (
                  <label htmlFor="reg-terms" className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-5 text-fg-2 select-none">
                    <Checkbox
                      id="reg-terms"
                      checked={field.value}
                      onCheckedChange={(v) => field.onChange(Boolean(v))}
                      aria-invalid={Boolean(errors.terms)}
                      className="mt-0.5"
                    />
                    <span>
                      I agree to use Athenia responsibly for academic study and acknowledge that uploaded course PDFs remain private to my account.
                    </span>
                  </label>
                )}
              />
              {errors.terms?.message && (
                <p role="alert" className="text-xs text-danger-ink">
                  {errors.terms.message}
                </p>
              )}
            </div>

            <Button type="submit" variant="gold" size="lg" loading={isSubmitting} className="w-full font-semibold">
              Start learning
            </Button>
          </form>
        </div>
      </AuthShell>
    </RedirectIfAuthenticated>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
