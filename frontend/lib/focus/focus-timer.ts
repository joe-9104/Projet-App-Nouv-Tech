import type { FocusInsightsData, FocusSessionRecord, FocusTimerSnapshot } from "@/lib/focus/focus-types";

export function clampMinutes(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Timestamp-based remaining-time calculation.
 * Immune to browser tab throttling, React rerenders, and timer drift.
 */
export function computeRemainingMs(
  snapshot: FocusTimerSnapshot,
  nowMs: number = Date.now(),
): number {
  if (snapshot.phase === "paused") {
    return Math.max(0, snapshot.pausedRemainingMs ?? snapshot.totalDurationMs);
  }
  if (
    (snapshot.phase === "focusing" || snapshot.phase === "break") &&
    snapshot.targetEndMs !== null
  ) {
    return Math.max(0, snapshot.targetEndMs - nowMs);
  }
  if (snapshot.phase === "completed") {
    return 0;
  }
  return snapshot.config.focusMinutes * 60_000;
}

export function computeElapsedMinutes(
  totalDurationMs: number,
  remainingMs: number,
): number {
  const elapsedMs = Math.max(0, totalDurationMs - remainingMs);
  return Math.max(1, Math.round(elapsedMs / 60_000));
}

export function computeProgressRatio(
  totalDurationMs: number,
  remainingMs: number,
): number {
  if (totalDurationMs <= 0) return 0;
  const elapsed = totalDurationMs - remainingMs;
  return Math.max(0, Math.min(1, elapsed / totalDurationMs));
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `focus-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

const DAY_SHORTS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function toLocalDateIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Computes honest personal focus insights strictly from actual recorded sessions.
 */
export function computeFocusInsights(
  sessions: FocusSessionRecord[],
  now: Date = new Date(),
): FocusInsightsData {
  const completed = sessions.filter((s) => s.status === "completed");

  // Anchor Monday–Sunday to current local week
  const jsDay = now.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
  const weekDates = DAY_SHORTS.map((dayShort, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    return { dayShort, dateIso: toLocalDateIso(d), minutes: 0 };
  });
  const weekMap = new Map(weekDates.map((d) => [d.dateIso, d]));

  const subjectMinutes = new Map<string, number>();
  let totalMinutesAll = 0;

  for (const s of completed) {
    totalMinutesAll += s.actualMinutes;
    const d = new Date(s.completedAt || s.startedAt);
    const iso = toLocalDateIso(d);
    const bucket = weekMap.get(iso);
    if (bucket) {
      bucket.minutes += s.actualMinutes;
    }
    const subj = s.subject.trim();
    if (subj) {
      subjectMinutes.set(subj, (subjectMinutes.get(subj) ?? 0) + s.actualMinutes);
    }
  }

  let mostStudiedSubject: string | null = null;
  let maxSubjMin = 0;
  for (const [subj, mins] of subjectMinutes.entries()) {
    if (mins > maxSubjMin) {
      maxSubjMin = mins;
      mostStudiedSubject = subj;
    }
  }

  const totalMinutesThisWeek = weekDates.reduce((sum, d) => sum + d.minutes, 0);
  const activeDaysThisWeek = weekDates.filter((d) => d.minutes > 0).length;
  const averageDurationMinutes =
    completed.length > 0 ? Math.round(totalMinutesAll / completed.length) : 0;

  return {
    totalMinutesThisWeek,
    completedSessionsCount: completed.length,
    mostStudiedSubject,
    averageDurationMinutes,
    activeDaysThisWeek,
    dailyBreakdown: weekDates,
  };
}
