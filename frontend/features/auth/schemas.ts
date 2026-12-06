import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter your email").email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, "Enter your first name").max(150, "First name is too long"),
    lastName: z.string().trim().min(1, "Enter your last name").max(150, "Last name is too long"),
    email: z.string().trim().min(1, "Enter your email").email("Enter a valid email address"),
    birthDate: z
      .string()
      .min(1, "Enter your date of birth")
      .refine((val) => {
        const d = new Date(val);
        if (Number.isNaN(d.getTime())) return false;
        const now = new Date();
        return d < now && d.getFullYear() >= 1920;
      }, "Enter a valid date of birth"),
    password: z.string().min(8, "Use at least 8 characters").max(128, "That password is too long"),
    confirmPassword: z.string().min(1, "Confirm your password"),
    terms: z.boolean().refine((v) => v, "You need to accept the terms to create an account"),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don’t match" });
export type RegisterValues = z.infer<typeof registerSchema>;

export const forgotSchema = z.object({
  email: z.string().trim().min(1, "Enter your email").email("Enter a valid email address"),
});
export type ForgotValues = z.infer<typeof forgotSchema>;

export const resetSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters").max(128),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don’t match" });
export type ResetValues = z.infer<typeof resetSchema>;

/** Splits "Ada Lovelace King" → first "Ada", last "Lovelace King" for the backend's first_name/last_name. */
export function splitName(full: string): { first_name: string; last_name: string } {
  const parts = full.trim().split(/\s+/);
  return { first_name: parts[0] ?? "", last_name: parts.slice(1).join(" ") };
}

export interface PasswordCheck {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  rules: { id: string; label: string; ok: boolean }[];
}

/** UX-only estimate; the backend's Django validators are the source of truth. */
export function checkPassword(pw: string): PasswordCheck {
  const rules = [
    { id: "len", label: "At least 8 characters", ok: pw.length >= 8 },
    { id: "mix", label: "Upper and lower case letters", ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw) },
    { id: "num", label: "A number", ok: /\d/.test(pw) },
    { id: "sym", label: "A symbol or a 12+ character passphrase", ok: /[^A-Za-z0-9]/.test(pw) || pw.length >= 12 },
  ];
  const passed = rules.filter((r) => r.ok).length;
  const score = (pw.length === 0 ? 0 : Math.max(1, passed)) as PasswordCheck["score"];
  const label = pw.length === 0 ? "" : ["", "Weak", "Fair", "Good", "Strong"][score];
  return { score, label, rules };
}
