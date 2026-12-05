"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, Mail, User as UserIcon } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { AuthShell } from "@/features/auth/auth-shell";
import { RedirectIfAuthenticated } from "@/features/auth/guards";
import { useAuth } from "@/features/auth/auth-provider";
import { PasswordInput, PasswordStrength } from "@/features/auth/password-fields";
import { GoogleSignInButton } from "@/features/auth/google-button";
import { registerSchema, type RegisterValues } from "@/features/auth/schemas";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { Alert } from "@/components/ui/alert";
import { ApiError } from "@/lib/api/errors";
import { safeRedirect } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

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
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      birthDate: "",
      password: "",
      confirmPassword: "",
      terms: false,
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const passwordValue = watch("password");

  async function onSubmit(values: RegisterValues) {
    setServerError(null);
    try {
      const user = await registerAccount({
        email: values.email,
        password: values.password,
        first_name: values.firstName.trim(),
        last_name: values.lastName.trim(),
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
        if (err.fieldErrors.first_name?.[0]) setError("firstName", { message: err.fieldErrors.first_name[0] });
        if (err.fieldErrors.last_name?.[0]) setError("lastName", { message: err.fieldErrors.last_name[0] });
        setServerError(err.message);
      } else {
        setServerError("Unable to create your account right now. Please try again.");
      }
    }
  }

  return (
    <RedirectIfAuthenticated to={nextUrl}>
      <AuthShell
        visualVariant="register"
        title="Create your Athenia account"
        subtitle="Import your university courses and build a calibrated, source-grounded learning workspace."
        footer={
          <>
            Already have an account?{" "}
            <Link
              href={`/login${nextUrl !== "/dashboard" ? `?next=${encodeURIComponent(nextUrl)}` : ""}`}
              className="font-medium text-fg underline decoration-gold/80 underline-offset-4 transition-colors hover:decoration-gold hover:text-gold-ink"
            >
              Sign in
            </Link>
          </>
        }
      >
        <div className="space-y-5">
          {serverError && <Alert tone="error">{serverError}</Alert>}

          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.08, ease: EASE }}
          >
            <GoogleSignInButton
              mode="signup"
              disabled={isSubmitting}
              onSuccess={() => {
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
              transition={{ duration: 0.24, delay: 0.12, ease: EASE }}
              className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
            >
              <Field label="First name" htmlFor="reg-first-name" error={errors.firstName?.message}>
                <Input
                  id="reg-first-name"
                  autoComplete="given-name"
                  placeholder="Clara"
                  leading={<UserIcon />}
                  className="h-11"
                  aria-invalid={Boolean(errors.firstName)}
                  {...register("firstName")}
                />
              </Field>

              <Field label="Last name" htmlFor="reg-last-name" error={errors.lastName?.message}>
                <Input
                  id="reg-last-name"
                  autoComplete="family-name"
                  placeholder="Moreau"
                  className="h-11"
                  aria-invalid={Boolean(errors.lastName)}
                  {...register("lastName")}
                />
              </Field>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.15, ease: EASE }}
            >
              <Field label="University or personal email" htmlFor="reg-email" error={errors.email?.message}>
                <Input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  placeholder="clara.moreau@university.edu"
                  leading={<Mail />}
                  className="h-11"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
              </Field>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.18, ease: EASE }}
            >
              <Field label="Date of birth" htmlFor="reg-birthdate" error={errors.birthDate?.message}>
                <Input
                  id="reg-birthdate"
                  type="date"
                  autoComplete="bday"
                  max={new Date().toISOString().slice(0, 10)}
                  leading={<Calendar />}
                  className="h-11"
                  aria-invalid={Boolean(errors.birthDate)}
                  {...register("birthDate")}
                />
              </Field>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.21, ease: EASE }}
              className="space-y-2"
            >
              <Field label="Password" htmlFor="reg-password" error={errors.password?.message}>
                <PasswordInput
                  id="reg-password"
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  className="h-11"
                  aria-invalid={Boolean(errors.password)}
                  {...register("password")}
                />
              </Field>
              <PasswordStrength value={passwordValue} />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.24, ease: EASE }}
            >
              <Field label="Confirm password" htmlFor="reg-confirm" error={errors.confirmPassword?.message}>
                <PasswordInput
                  id="reg-confirm"
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  className="h-11"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register("confirmPassword")}
                />
              </Field>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.27, ease: EASE }}
              className="space-y-1.5 pt-1"
            >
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
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.3, ease: EASE }}
              className="pt-1"
            >
              <Button
                type="submit"
                variant="gold"
                size="lg"
                loading={isSubmitting}
                className="w-full rounded-lg font-semibold tracking-[-0.005em] transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-[0.5px] hover:bg-[#f9c331] hover:shadow-[0_6px_18px_-6px_rgb(245_185_27/0.55),0_0_0_3px_rgb(245_185_27/0.16)] active:translate-y-0"
              >
                {isSubmitting ? "Creating account..." : "Create account"}
              </Button>
            </motion.div>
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
