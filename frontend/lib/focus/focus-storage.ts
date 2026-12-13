import type { FocusSessionRecord, FocusTimerSnapshot } from "@/lib/focus/focus-types";

function snapshotKey(userId: string | null | undefined): string {
  return `athenia.focus.active.${userId || "anon"}.v1`;
}

function historyKey(userId: string | null | undefined): string {
  return `athenia.focus.history.${userId || "anon"}.v1`;
}

function distractionFreeKey(userId: string | null | undefined): string {
  return `athenia.focus.zen.${userId || "anon"}.v1`;
}

export function loadActiveFocusSnapshot(
  userId: string | null | undefined,
): FocusTimerSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(snapshotKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FocusTimerSnapshot>;
    if (
      !parsed ||
      typeof parsed.clientSessionId !== "string" ||
      typeof parsed.phase !== "string" ||
      !parsed.config ||
      !parsed.objective
    ) {
      return null;
    }
    return parsed as FocusTimerSnapshot;
  } catch {
    return null;
  }
}

export function saveActiveFocusSnapshot(
  userId: string | null | undefined,
  snapshot: FocusTimerSnapshot | null,
): void {
  if (typeof window === "undefined") return;
  try {
    if (!snapshot || snapshot.phase === "setup") {
      window.localStorage.removeItem(snapshotKey(userId));
    } else {
      window.localStorage.setItem(snapshotKey(userId), JSON.stringify(snapshot));
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function loadLocalFocusHistory(
  userId: string | null | undefined,
): FocusSessionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(historyKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is FocusSessionRecord =>
        Boolean(r) &&
        typeof r === "object" &&
        typeof r.id === "string" &&
        typeof r.clientSessionId === "string" &&
        typeof r.actualMinutes === "number",
    );
  } catch {
    return [];
  }
}

export function saveLocalFocusHistory(
  userId: string | null | undefined,
  records: FocusSessionRecord[],
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      historyKey(userId),
      JSON.stringify(records.slice(0, 60)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDistractionFreePref(
  userId: string | null | undefined,
): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(distractionFreeKey(userId)) === "1";
  } catch {
    return false;
  }
}

export function saveDistractionFreePref(
  userId: string | null | undefined,
  enabled: boolean,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(distractionFreeKey(userId), enabled ? "1" : "0");
  } catch {
    // Ignore
  }
}
