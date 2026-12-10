/**
 * Client-side persistence for Athenia Guided Tours.
 *
 * Scoped per authenticated user ID (no sensitive fields stored).
 * Backend currently exposes no onboarding-preference endpoint; this module
 * acts as a clean localStorage + sessionStorage boundary that can later sync
 * with PATCH /api/auth/me/ without changing any UI code.
 */

export interface PersistedTourProgress {
  completedMainTour: boolean;
  dismissedWelcome: boolean;
  interruptedStepIndex: number | null;
  completedPageTours: string[];
  updatedAt: string;
}

export interface ActiveCrossRouteTour {
  tourId: "main" | string;
  stepIndex: number;
  startedAt: number;
}

const ACTIVE_SESSION_KEY = "athenia.guided_tour.active_session.v1";

function userStorageKey(userId: string): string {
  return `athenia.guided_tour.user.${userId}.v1`;
}

const DEFAULT_PROGRESS: PersistedTourProgress = {
  completedMainTour: false,
  dismissedWelcome: false,
  interruptedStepIndex: null,
  completedPageTours: [],
  updatedAt: "",
};

export function loadUserTourProgress(userId: string | null | undefined): PersistedTourProgress {
  if (typeof window === "undefined" || !userId) return { ...DEFAULT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(userStorageKey(userId));
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PersistedTourProgress>;
    return {
      completedMainTour: Boolean(parsed.completedMainTour),
      dismissedWelcome: Boolean(parsed.dismissedWelcome),
      interruptedStepIndex:
        typeof parsed.interruptedStepIndex === "number" ? parsed.interruptedStepIndex : null,
      completedPageTours: Array.isArray(parsed.completedPageTours)
        ? parsed.completedPageTours.filter((x): x is string => typeof x === "string")
        : [],
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveUserTourProgress(
  userId: string | null | undefined,
  patch: Partial<PersistedTourProgress>,
): PersistedTourProgress {
  const current = loadUserTourProgress(userId);
  const next: PersistedTourProgress = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined" && userId) {
    try {
      window.localStorage.setItem(userStorageKey(userId), JSON.stringify(next));
    } catch {
      // Ignore quota / private-mode storage errors
    }
  }
  return next;
}

export function loadActiveCrossRouteTour(): ActiveCrossRouteTour | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveCrossRouteTour>;
    if (typeof parsed.tourId !== "string" || typeof parsed.stepIndex !== "number") return null;
    // Expire stale cross-route state after 30 minutes
    if (typeof parsed.startedAt === "number" && Date.now() - parsed.startedAt > 30 * 60 * 1000) {
      window.sessionStorage.removeItem(ACTIVE_SESSION_KEY);
      return null;
    }
    return {
      tourId: parsed.tourId,
      stepIndex: parsed.stepIndex,
      startedAt: typeof parsed.startedAt === "number" ? parsed.startedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveActiveCrossRouteTour(state: ActiveCrossRouteTour | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!state) {
      window.sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      window.sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage errors
  }
}
