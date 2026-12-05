import type { ConfidenceLevel, MasteryState } from "@/types/learning";

/** Minimum observations before a concept can be classified at all. */
export const MIN_OBSERVATIONS = 3;

export const MASTERY_THRESHOLDS = { developing: 55, high: 80 } as const;

/**
 * Classify mastery from accuracy + number of observations.
 * Fewer than MIN_OBSERVATIONS ⇒ "unknown" (never 0%).
 */
export function masteryState(accuracy: number | null, observations: number): MasteryState {
  if (accuracy === null || observations < MIN_OBSERVATIONS) return "unknown";
  if (accuracy >= MASTERY_THRESHOLDS.high) return "high";
  if (accuracy >= MASTERY_THRESHOLDS.developing) return "developing";
  return "low";
}

export function confidenceFromObservations(observations: number): ConfidenceLevel {
  if (observations < MIN_OBSERVATIONS) return "insufficient";
  if (observations < 6) return "low";
  if (observations < 10) return "moderate";
  return "high";
}

export const MASTERY_META: Record<
  MasteryState,
  { label: string; short: string; color: string; bg: string; ink: string; rule: string }
> = {
  unknown: {
    label: "Unknown",
    short: "Not enough data",
    color: "var(--color-mastery-unknown)",
    bg: "bg-surface-2",
    ink: "text-fg-2",
    rule: `< ${MIN_OBSERVATIONS} observations`,
  },
  low: {
    label: "Low mastery",
    short: "Needs review",
    color: "var(--color-mastery-low)",
    bg: "bg-danger-bg",
    ink: "text-danger-ink",
    rule: `< ${MASTERY_THRESHOLDS.developing}% accuracy`,
  },
  developing: {
    label: "Developing",
    short: "Improving",
    color: "var(--color-mastery-developing)",
    bg: "bg-warning-bg",
    ink: "text-warning-ink",
    rule: `${MASTERY_THRESHOLDS.developing}–${MASTERY_THRESHOLDS.high - 1}% accuracy`,
  },
  high: {
    label: "High mastery",
    short: "Solid",
    color: "var(--color-mastery-high)",
    bg: "bg-success-bg",
    ink: "text-success",
    rule: `≥ ${MASTERY_THRESHOLDS.high}% accuracy`,
  },
};

export const CONFIDENCE_LABEL: Record<ConfidenceLevel, string> = {
  insufficient: "Insufficient data",
  low: "Low confidence",
  moderate: "Moderate confidence",
  high: "High confidence",
};
