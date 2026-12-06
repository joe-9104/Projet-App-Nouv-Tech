/**
 * PREVIEW DATA — NOT FROM THE BACKEND.
 *
 * System C notifications endpoints (GET /api/notifications/, PATCH /read/, POST /mark-all-read/)
 * are not implemented in Django yet. Every surface displaying these entries MUST render
 * <PreviewBadge feature="notifications" /> or <PreviewBanner feature="notifications" />,
 * and zero-history mode hides them completely.
 */
import type { NotificationCategory, NotificationDto } from "@/types/notifications";

interface NotificationFixture {
  id: string;
  category: NotificationCategory;
  title: string;
  description: string;
  /** Bucketed relative offset so Today / Yesterday / Earlier groups stay accurate regardless of wall-clock date. */
  bucket: "today" | "yesterday" | "earlier";
  /** Minutes ago for "today", hour of day (0-23) for "yesterday", or days ago for "earlier". */
  offset: number;
  read: boolean;
  href: string;
  meta?: string;
}

const FIXTURES: NotificationFixture[] = [
  {
    id: "notif-quiz-cs229",
    category: "quiz_result",
    title: "CS 229 quiz graded — 80 / 100",
    description:
      "Backpropagation & Gradient Flow completed (8/10 correct). Review 2 missed questions on Residual Skip Connections.",
    bucket: "today",
    offset: 24,
    read: false,
    href: "/quizzes/results",
    meta: "80%",
  },
  {
    id: "notif-xp-cs229",
    category: "xp_reward",
    title: "+65 XP earned from QCM mastery",
    description:
      "Accuracy bonus unlocked for completing a 10-question exam-level QCM in CS 229 Lecture 08.",
    bucket: "today",
    offset: 25,
    read: false,
    href: "/gamification",
    meta: "+65 XP",
  },
  {
    id: "notif-recommendation-stat310",
    category: "recommendation",
    title: "Priority concept flagged: Conjugate Priors",
    description:
      "Accuracy dropped to 48% across 11 observations in STAT 310. A 20-minute guided review is queued in your Study Plan.",
    bucket: "today",
    offset: 115,
    read: false,
    href: "/study-plan",
    meta: "High priority",
  },
  {
    id: "notif-companion-focus",
    category: "companion",
    title: "Athena Companion is energized",
    description:
      "Consistent evening review kept your companion focus meter at 92%. Complete one short drill to lock in today's momentum.",
    bucket: "today",
    offset: 190,
    read: false,
    href: "/gamification",
    meta: "Focus 92%",
  },
  {
    id: "notif-streak-7d",
    category: "streak_milestone",
    title: "7-day study streak reached",
    description:
      "You completed at least one grounded reading or QCM session every day this week across 4 university courses.",
    bucket: "yesterday",
    offset: 20,
    read: false,
    href: "/gamification",
    meta: "7 days",
  },
  {
    id: "notif-reminder-lec08",
    category: "study_reminder",
    title: "Spaced repetition check: Lecture 08",
    description:
      "Residual Skip Connections (§5, p. 16) is due for a 10-minute recall review in the AI Study Workspace.",
    bucket: "yesterday",
    offset: 16,
    read: true,
    href: "/workspace/demo-cs229",
    meta: "CS 229",
  },
  {
    id: "notif-badge-jacobian",
    category: "badge_unlocked",
    title: "Badge unlocked: Gradient Architect",
    description:
      "Reached High mastery (≥85% with ≥8 observations) on Computational Graphs, Reverse-Mode AD, and Jacobian Chain Rule.",
    bucket: "yesterday",
    offset: 11,
    read: true,
    href: "/gamification",
    meta: "Badge",
  },
  {
    id: "notif-level-up-6",
    category: "level_up",
    title: "Reached Scholar Level 6",
    description:
      "You crossed 2,400 cumulative XP this semester. Calibrated mastery across active courses now sits at 76%.",
    bucket: "earlier",
    offset: 3,
    read: true,
    href: "/gamification",
    meta: "Level 6",
  },
  {
    id: "notif-analytics-weekly",
    category: "general",
    title: "Weekly mastery digest ready",
    description:
      "Overall calibrated mastery rose +3.0% over the past week with 24 new concept observations recorded.",
    bucket: "earlier",
    offset: 4,
    read: true,
    href: "/analytics",
    meta: "+3.0%",
  },
  {
    id: "notif-diagnostic-em",
    category: "recommendation",
    title: "Diagnostic calibration recommended",
    description:
      "Expectation–Maximization has fewer than 3 observations — take a quick baseline quiz so your learner model can calibrate it.",
    bucket: "earlier",
    offset: 6,
    read: true,
    href: "/quizzes?course=stat310&concept=expectation-maximization",
    meta: "Unknown · 1 obs",
  },
];

function resolveFixtureTimestamp(fixture: NotificationFixture, nowMs: number): string {
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  if (fixture.bucket === "today") {
    const candidate = nowMs - fixture.offset * 60_000;
    // Keep "today" notifications strictly on today's local calendar day even right after midnight.
    const clamped = Math.max(startOfToday + 60_000, Math.min(nowMs - 60_000, candidate));
    return new Date(clamped).toISOString();
  }

  if (fixture.bucket === "yesterday") {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, fixture.offset, 15, 0, 0);
    return d.toISOString();
  }

  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - fixture.offset, 14, 30, 0, 0);
  return d.toISOString();
}

/**
 * Generates realistic preview notifications covering all 9 System C categories across
 * Today, Yesterday, and Earlier timestamps.
 */
export function buildPreviewNotifications(nowMs = Date.now()): NotificationDto[] {
  return FIXTURES.map((f) => ({
    id: f.id,
    category: f.category,
    title: f.title,
    description: f.description,
    createdAt: resolveFixtureTimestamp(f, nowMs),
    read: f.read,
    href: f.href,
    meta: f.meta,
  }));
}

/** Deterministic anchor for SSR/initial static reference. */
export const STATIC_REFERENCE_TIME = Date.UTC(2026, 11, 4, 23, 0, 0);

export const previewNotifications: NotificationDto[] = buildPreviewNotifications(STATIC_REFERENCE_TIME);
