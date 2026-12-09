"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, GraduationCap, KeyRound, LogOut, RotateCcw, Save, ShieldCheck, Sliders } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { displayName, ME_KEY, useAuth } from "@/features/auth/auth-provider";
import { useDocuments } from "@/features/documents/use-documents";
import { profileApi } from "@/features/profile/profile.api";
import { PasswordInput, PasswordStrength } from "@/features/auth/password-fields";
import { INTEGRATION, type IntegrationEntry } from "@/config/integration";
import { API_BASE_URL } from "@/config/env";
import { LearnerModeSwitch, PreviewBadge } from "@/components/preview";
import { PedagogicalProfileSection } from "./pedagogical-profile-section";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Field, Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Switch } from "@/components/ui/controls";
import { PageHeader, SectionHeader, Surface } from "@/components/ui/surface";
import { Enter } from "@/components/motion";
import { ApiError } from "@/lib/api/errors";
import { initials } from "@/lib/utils";

interface LocalAcademicPrefs {
  birthDate: string;
  program: string;
  institution: string;
  semester: string;
  weeklyGoalHours: number;
  alwaysCitePages: boolean;
  weeklyDigest: boolean;
  lowMasteryAlerts: boolean;
  defaultQuizQuestions: string;
}

const DEFAULT_PREFS: LocalAcademicPrefs = {
  birthDate: "",
  program: "",
  institution: "",
  semester: "",
  weeklyGoalHours: 8,
  alwaysCitePages: true,
  weeklyDigest: false,
  lowMasteryAlerts: true,
  defaultQuizQuestions: "5",
};

const PREFS_KEY = "athenia.preferences.v1";
const PREFS_EVENT = "athenia:prefs-change";
let cachedPrefsRaw: string | null = null;
let cachedPrefsObj: LocalAcademicPrefs = DEFAULT_PREFS;

function readPrefs(): LocalAcademicPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw === cachedPrefsRaw) return cachedPrefsObj;
    cachedPrefsRaw = raw;
    cachedPrefsObj = raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<LocalAcademicPrefs>) } : DEFAULT_PREFS;
    return cachedPrefsObj;
  } catch {
    return DEFAULT_PREFS;
  }
}

function subscribePrefs(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const onChange = () => cb();
  window.addEventListener(PREFS_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PREFS_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function useLocalPrefs() {
  const stored = useSyncExternalStore<LocalAcademicPrefs>(subscribePrefs, readPrefs, () => DEFAULT_PREFS);
  const [draft, setDraft] = useState<LocalAcademicPrefs | null>(null);
  const prefs = draft ?? stored;

  function setPrefs(next: LocalAcademicPrefs) {
    setDraft(next);
  }

  function save(next: LocalAcademicPrefs) {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(PREFS_KEY, serialized);
      cachedPrefsRaw = serialized;
      cachedPrefsObj = next;
      setDraft(null);
      window.dispatchEvent(new CustomEvent(PREFS_EVENT));
      toast.success("Preferences saved on this browser", {
        description: "Server-side settings persistence awaits GET/PATCH /api/settings/.",
      });
    } catch {
      toast.error("Could not save preferences to local storage.");
    }
  }

  return { prefs, setPrefs, save };
}

const accountSchema = z.object({
  first_name: z.string().trim().min(1, "Enter your first name").max(150),
  last_name: z.string().trim().max(150),
  email: z.string().trim().email("Enter a valid email address"),
});
type AccountFormValues = z.infer<typeof accountSchema>;

const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    new_password: z.string().min(8, "Use at least 8 characters").max(128),
    confirm_password: z.string().min(1, "Confirm your new password"),
  })
  .refine((v) => v.new_password === v.confirm_password, {
    path: ["confirm_password"],
    message: "New passwords don't match",
  });
type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

function AccountCredentialsEditor({
  firstName,
  lastName,
  email,
}: {
  firstName: string;
  lastName: string;
  email: string;
}) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<AccountFormValues>({
    resolver: zodResolver(accountSchema),
    values: { first_name: firstName, last_name: lastName, email },
  });

  async function onSubmit(values: AccountFormValues) {
    setServerError(null);
    try {
      const updated = await profileApi.updateMe(values);
      qc.setQueryData(ME_KEY, updated);
      reset({
        first_name: updated.first_name,
        last_name: updated.last_name,
        email: updated.email,
      });
      toast.success("Account details updated.");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors.email?.[0]) setError("email", { message: err.fieldErrors.email[0] });
        if (err.fieldErrors.first_name?.[0]) setError("first_name", { message: err.fieldErrors.first_name[0] });
        if (err.fieldErrors.last_name?.[0]) setError("last_name", { message: err.fieldErrors.last_name[0] });
        setServerError(err.message);
      } else {
        setServerError("Could not update your account profile.");
      }
    }
  }

  return (
    <Surface className="p-6">
      <SectionHeader
        title={
          <span className="inline-flex items-center gap-2">
            Account details
            <Badge tone="success">Live</Badge>
          </span>
        }
        description="Synced directly with your Django user account (GET / PATCH /api/auth/me/)."
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" htmlFor="prof-first" error={errors.first_name?.message}>
            <Input id="prof-first" aria-invalid={Boolean(errors.first_name)} {...register("first_name")} />
          </Field>
          <Field label="Last name" htmlFor="prof-last" error={errors.last_name?.message}>
            <Input id="prof-last" aria-invalid={Boolean(errors.last_name)} {...register("last_name")} />
          </Field>
        </div>

        <Field label="Email address" htmlFor="prof-email" error={errors.email?.message}>
          <Input id="prof-email" type="email" aria-invalid={Boolean(errors.email)} {...register("email")} />
        </Field>

        {serverError && (
          <Alert tone="error" title="Could not update account">
            {serverError}
          </Alert>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-4">
          <span className="text-xs text-fg-3">
            {isDirty ? "Unsaved edits detected" : "Synced with current session"}
          </span>
          <div className="flex items-center gap-2">
            {isDirty && (
              <Button type="button" variant="ghost" size="sm" onClick={() => { reset(); setServerError(null); }}>
                <RotateCcw className="size-3.5" />
                Cancel
              </Button>
            )}
            <Button type="submit" variant="primary" size="sm" disabled={!isDirty} loading={isSubmitting}>
              <Save />
              Save account
            </Button>
          </div>
        </div>
      </form>
    </Surface>
  );
}

function ChangePasswordCard() {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    watch,
    setError,
    reset,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: "", new_password: "", confirm_password: "" },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const newPasswordValue = watch("new_password");

  async function onSubmit(values: ChangePasswordValues) {
    setServerError(null);
    try {
      const res = await profileApi.changePassword({
        current_password: values.current_password,
        new_password: values.new_password,
      });
      reset();
      toast.success(res.detail || "Password updated successfully.");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors.current_password?.[0]) {
          setError("current_password", { message: err.fieldErrors.current_password[0] });
        }
        if (err.fieldErrors.new_password?.[0]) {
          setError("new_password", { message: err.fieldErrors.new_password.join(" ") });
        }
        setServerError(err.message);
      } else {
        setServerError("Could not change your password.");
      }
    }
  }

  return (
    <Surface className="p-6">
      <SectionHeader
        title={
          <span className="inline-flex items-center gap-2">
            <KeyRound className="size-4 text-champagne" />
            Change password
            <Badge tone="success">Live</Badge>
          </span>
        }
        description="Update your password securely while keeping your current session active."
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
        <Field label="Current password" htmlFor="cp-current" error={errors.current_password?.message}>
          <PasswordInput id="cp-current" autoComplete="current-password" aria-invalid={Boolean(errors.current_password)} {...register("current_password")} />
        </Field>

        <div className="space-y-2">
          <Field label="New password" htmlFor="cp-new" error={errors.new_password?.message}>
            <PasswordInput id="cp-new" autoComplete="new-password" aria-invalid={Boolean(errors.new_password)} {...register("new_password")} />
          </Field>
          <PasswordStrength value={newPasswordValue} />
        </div>

        <Field label="Confirm new password" htmlFor="cp-confirm" error={errors.confirm_password?.message}>
          <PasswordInput id="cp-confirm" autoComplete="new-password" aria-invalid={Boolean(errors.confirm_password)} {...register("confirm_password")} />
        </Field>

        {serverError && (
          <Alert tone="error" title="Password was not changed">
            {serverError}
          </Alert>
        )}

        <div className="flex justify-end gap-2 border-t border-line-subtle pt-4">
          {isDirty && (
            <Button type="button" variant="ghost" size="sm" onClick={() => { reset(); setServerError(null); }}>
              Cancel
            </Button>
          )}
          <Button type="submit" variant="secondary" size="sm" disabled={!isDirty} loading={isSubmitting}>
            Update password
          </Button>
        </div>
      </form>
    </Surface>
  );
}

export function ProfileView() {
  const { user, logout } = useAuth();
  const docs = useDocuments();
  const router = useRouter();
  const { prefs, setPrefs, save } = useLocalPrefs();
  const fullName = displayName(user);

  async function handleSignOut() {
    await logout();
    toast.success("Signed out");
    router.replace("/login");
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow="Student Identity & Learner Profile"
          title="Profile"
          description="Your authenticated Athenia account, pedagogical mastery summary, and academic context."
          actions={
            <>
              <LearnerModeSwitch />
              <Button asChild variant="secondary">
                <Link href="/settings">
                  <Sliders />
                  Settings
                </Link>
              </Button>
              <Button variant="danger-ghost" onClick={handleSignOut}>
                <LogOut />
                Sign out
              </Button>
            </>
          }
        />
      </Enter>

      {/* Live Authenticated Identity Banner */}
      <Surface className="p-6">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-ink text-xl font-semibold text-gold ring-4 ring-gold-tint">
              {initials(fullName || "?")}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-fg">{fullName || "Student"}</h2>
                <Badge tone="success">
                  <CheckCircle2 />
                  Verified Session
                </Badge>
              </div>
              <p className="mt-0.5 font-mono text-xs text-fg-2">{user?.email}</p>
              <p className="mt-1 text-xs text-fg-2">
                {prefs.program} · {prefs.semester}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-line-subtle pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <div>
              <p className="text-xs text-fg-3">Account ID</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-fg">#{user?.id ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-fg-3">Private PDFs</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-fg">{docs.data?.count ?? 0}</p>
            </div>
          </div>
        </div>
      </Surface>

      {/* Pedagogical Profile Summary (C-US01) */}
      <PedagogicalProfileSection />

      {/* Editable Account Credentials + Academic Context */}
      <div className="grid gap-6 lg:grid-cols-2">
        <AccountCredentialsEditor
          firstName={user?.first_name ?? ""}
          lastName={user?.last_name ?? ""}
          email={user?.email ?? ""}
        />

        <Surface className="p-6">
          <SectionHeader
            title={
              <span className="inline-flex items-center gap-2">
                <GraduationCap className="size-4 text-champagne" />
                Academic profile
                <PreviewBadge feature="profile" />
              </span>
            }
            description="Stored locally on this browser until backend profile persistence is enabled."
          />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(prefs);
            }}
            className="mt-5 space-y-4"
          >
            <Field label="Date of birth" htmlFor="acad-bday">
              <Input
                id="acad-bday"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                value={prefs.birthDate}
                onChange={(e) => setPrefs({ ...prefs, birthDate: e.target.value })}
              />
            </Field>
            <Field label="Degree program" htmlFor="acad-program">
              <Input
                id="acad-program"
                value={prefs.program}
                onChange={(e) => setPrefs({ ...prefs, program: e.target.value })}
              />
            </Field>
            <Field label="University / Faculty" htmlFor="acad-inst">
              <Input
                id="acad-inst"
                value={prefs.institution}
                onChange={(e) => setPrefs({ ...prefs, institution: e.target.value })}
              />
            </Field>
            <Field label="Current semester" htmlFor="acad-sem">
              <Select value={prefs.semester} onValueChange={(v) => setPrefs({ ...prefs, semester: v })}>
                <SelectTrigger id="acad-sem">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Fall Semester 2026">Fall Semester 2026</SelectItem>
                  <SelectItem value="Spring Semester 2027">Spring Semester 2027</SelectItem>
                  <SelectItem value="Research / Thesis Year">Research / Thesis Year</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <div className="flex justify-end border-t border-line-subtle pt-4">
              <Button type="submit" variant="primary" size="sm">
                <Save />
                Save academic context
              </Button>
            </div>
          </form>
        </Surface>
      </div>

      {/* Password Change Boundary */}
      <ChangePasswordCard />
    </div>
  );
}

export function SettingsView() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const { prefs, setPrefs, save } = useLocalPrefs();

  async function handleSignOut() {
    await logout();
    toast.success("Signed out of current session");
    router.replace("/login");
  }

  const integrationEntries = Object.entries(INTEGRATION) as [string, IntegrationEntry][];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow="Workspace Configuration"
          title="Settings"
          description="Manage AI citation behavior, study targets, session security, and inspect live Django API connectivity."
          actions={
            <Button asChild variant="secondary">
              <Link href="/profile">View profile</Link>
            </Button>
          }
        />
      </Enter>

      {/* AI & Study Preferences */}
      <Surface className="p-6">
        <SectionHeader
          title={
            <span className="inline-flex items-center gap-2">
              Study &amp; AI Workspace preferences
              <PreviewBadge feature="profile" />
            </span>
          }
          description="Saved locally in this browser until GET/PATCH /api/settings/ is added to the backend."
        />

        <div className="mt-5 divide-y divide-line-subtle">
          <div className="flex items-center justify-between gap-4 py-4 first:pt-0">
            <div>
              <p className="text-sm font-medium text-fg">Always cite page &amp; section numbers</p>
              <p className="text-xs text-fg-2">Display page and section provenance badges on every retrieved passage in the AI Workspace.</p>
            </div>
            <Switch
              checked={prefs.alwaysCitePages}
              onCheckedChange={(v) => setPrefs({ ...prefs, alwaysCitePages: v })}
              aria-label="Always cite page and section numbers"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium text-fg">Priority concept gap alerts</p>
              <p className="text-xs text-fg-2">Highlight concepts whose calibrated accuracy falls below 55% across 3+ observations.</p>
            </div>
            <Switch
              checked={prefs.lowMasteryAlerts}
              onCheckedChange={(v) => setPrefs({ ...prefs, lowMasteryAlerts: v })}
              aria-label="Priority concept gap alerts"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium text-fg">Weekly mastery digest</p>
              <p className="text-xs text-fg-2">Prepare a Sunday summary of mastery trajectory and uncalibrated concepts.</p>
            </div>
            <Switch
              checked={prefs.weeklyDigest}
              onCheckedChange={(v) => setPrefs({ ...prefs, weeklyDigest: v })}
              aria-label="Weekly mastery digest"
            />
          </div>

          <div className="grid gap-4 py-4 sm:grid-cols-2">
            <Field label="Weekly study target (hours)" htmlFor="set-goal">
              <Input
                id="set-goal"
                type="number"
                min={2}
                max={60}
                value={prefs.weeklyGoalHours}
                onChange={(e) => setPrefs({ ...prefs, weeklyGoalHours: Math.max(2, Number(e.target.value) || 16) })}
              />
            </Field>
            <Field label="Default quiz length" htmlFor="set-qcount">
              <Select
                value={prefs.defaultQuizQuestions}
                onValueChange={(v) => setPrefs({ ...prefs, defaultQuizQuestions: v })}
              >
                <SelectTrigger id="set-qcount">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5 questions (Quick check)</SelectItem>
                  <SelectItem value="8">8 questions (Standard drill)</SelectItem>
                  <SelectItem value="10">10 questions (Exam simulation)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </div>

        <div className="mt-4 flex justify-end border-t border-line-subtle pt-4">
          <Button variant="gold" onClick={() => save(prefs)}>
            <Save />
            Save preferences
          </Button>
        </div>
      </Surface>

      {/* Security & Session */}
      <Surface className="p-6">
        <SectionHeader
          title={
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4 text-success" />
              Session &amp; security
            </span>
          }
          description="Authenticated via HTTP-only Django session cookie and X-CSRFToken protection."
        />
        <div className="mt-4 flex flex-col justify-between gap-4 rounded-lg border border-line-subtle bg-canvas p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-fg">Signed in as {user?.email}</p>
            <p className="font-mono text-xs text-fg-2">API Base URL: {API_BASE_URL}</p>
          </div>
          <Button variant="danger" size="sm" onClick={handleSignOut}>
            <LogOut />
            Sign out
          </Button>
        </div>
      </Surface>

      {/* Backend Integration Matrix */}
      <Surface className="overflow-hidden">
        <div className="border-b border-line px-6 py-4">
          <SectionHeader
            title="Django backend integration contract"
            description="Live status of endpoints implemented by the backend vs. clearly isolated frontend preview modules."
          />
        </div>
        <div className="divide-y divide-line-subtle text-[13px]">
          {integrationEntries.map(([key, item]) => (
            <div key={key} className="flex flex-col justify-between gap-2 px-6 py-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-fg">{item.label}</span>
                  {item.status === "live" ? (
                    <Badge tone="success">Live</Badge>
                  ) : (
                    <Badge tone="gold">Preview boundary</Badge>
                  )}
                </div>
                {item.note && <p className="mt-0.5 text-xs text-fg-2">{item.note}</p>}
              </div>
              <code className="shrink-0 font-mono text-[11px] text-fg-2">{item.endpoints[0]}</code>
            </div>
          ))}
        </div>
      </Surface>
    </div>
  );
}
