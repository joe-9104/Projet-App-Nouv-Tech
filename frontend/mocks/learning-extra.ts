/**
 * EXTENDED PREVIEW DATA — NOT FROM THE BACKEND.
 *
 * Enriches `mocks/learning.ts` (without modifying it) with per-course mastery
 * trajectories, deterministic Knowledge Atlas coordinates, cross-course
 * conceptual bridges, and explicit mastery gap targets for `/analytics`,
 * `/knowledge-map`, and `/study-plan`.
 *
 * Always rendered behind <PreviewBanner /> / <PreviewBadge />.
 */
import { confidenceFromObservations } from "@/lib/mastery";
import {
  previewActivity,
  previewCompletedThisWeek,
  previewConcepts,
  previewCourses,
  previewMasteryHistory,
  previewRecommendations,
  previewWeeklyObjectives,
  previewWeeklyStudy,
} from "@/mocks/learning";
import type { ActivityItem, Concept, MasteryPoint, Recommendation } from "@/types/learning";

function extraConcept(
  id: string,
  name: string,
  courseId: string,
  accuracy: number | null,
  observations: number,
  related: string[],
  recent: number[],
  lastPracticed: string | null,
): Concept {
  return {
    id,
    name,
    courseId,
    accuracy,
    observations,
    confidence: confidenceFromObservations(observations),
    related,
    recent,
    lastPracticed,
  };
}

export const extraPreviewConcepts: Concept[] = [
  extraConcept(
    "kkt-duality",
    "KKT Conditions & Duality",
    "math240",
    null,
    1,
    ["convex-optimization", "regularization"],
    [],
    "2026-11-29T14:00:00",
  ),
  extraConcept(
    "spectral-norm-bounds",
    "Spectral Norm & Conditioning",
    "math240",
    51,
    4,
    ["svd", "low-rank", "vanishing-gradients"],
    [58, 54, 48, 51],
    "2026-12-02T11:15:00",
  ),
  extraConcept(
    "mcmc-sampling",
    "Markov Chain Monte Carlo",
    "stat310",
    66,
    5,
    ["posterior-updates", "expectation-maximization"],
    [52, 60, 63, 66],
    "2026-12-01T17:00:00",
  ),
  extraConcept(
    "quorum-replication",
    "Quorum Replication",
    "cs242",
    72,
    6,
    ["raft-consensus", "synchronization", "bayes-theorem"],
    [60, 65, 70, 72],
    "2026-12-02T15:30:00",
  ),
];

export const allPreviewConcepts: Concept[] = [...previewConcepts, ...extraPreviewConcepts];

/** Extra cross-course bridge explanations surfaced in the Knowledge Atlas inspector. */
export const BRIDGE_NOTES: Record<string, string> = {
  "convex-optimization--jacobian-chain-rule":
    "First-order gradient descent relies on local Jacobians to navigate convex and non-convex loss landscapes.",
  "jacobian-chain-rule--convex-optimization":
    "First-order gradient descent relies on local Jacobians to navigate convex and non-convex loss landscapes.",
  "spectral-norm-bounds--vanishing-gradients":
    "Repeated multiplication of Jacobians with largest singular value σ_max < 1 causes exponential gradient decay.",
  "vanishing-gradients--spectral-norm-bounds":
    "Repeated multiplication of Jacobians with largest singular value σ_max < 1 causes exponential gradient decay.",
  "kkt-duality--regularization":
    "Tikhonov / L2 regularization corresponds to the Lagrangian dual of norm-constrained risk minimization.",
  "regularization--kkt-duality":
    "Tikhonov / L2 regularization corresponds to the Lagrangian dual of norm-constrained risk minimization.",
  "convex-optimization--expectation-maximization":
    "Each M-step maximizes a concave evidence lower bound (ELBO) constructed via Jensen's inequality.",
  "expectation-maximization--convex-optimization":
    "Each M-step maximizes a concave evidence lower bound (ELBO) constructed via Jensen's inequality.",
  "bayes-theorem--quorum-replication":
    "Probabilistic quorum availability models replica fault independence using conditional probability bounds.",
  "quorum-replication--bayes-theorem":
    "Probabilistic quorum availability models replica fault independence using conditional probability bounds.",
};

/** Course-specific 6-week mastery histories so course filters update charts dynamically. */
export const courseMasteryHistory: Record<string, MasteryPoint[]> = {
  all: previewMasteryHistory,
  cs229: [
    { week: "W1", mastery: 62, observations: 8 },
    { week: "W2", mastery: 66, observations: 19 },
    { week: "W3", mastery: 69, observations: 31 },
    { week: "W4", mastery: 73, observations: 45 },
    { week: "W5", mastery: 75, observations: 57 },
    { week: "W6", mastery: 77, observations: 68 },
  ],
  math240: [
    { week: "W1", mastery: 68, observations: 5 },
    { week: "W2", mastery: 71, observations: 12 },
    { week: "W3", mastery: 73, observations: 19 },
    { week: "W4", mastery: 75, observations: 26 },
    { week: "W5", mastery: 76, observations: 34 },
    { week: "W6", mastery: 75, observations: 40 },
  ],
  stat310: [
    { week: "W1", mastery: 54, observations: 4 },
    { week: "W2", mastery: 56, observations: 9 },
    { week: "W3", mastery: 55, observations: 16 },
    { week: "W4", mastery: 59, observations: 24 },
    { week: "W5", mastery: 61, observations: 32 },
    { week: "W6", mastery: 63, observations: 40 },
  ],
  cs242: [
    { week: "W1", mastery: 70, observations: 4 },
    { week: "W2", mastery: 72, observations: 8 },
    { week: "W3", mastery: 74, observations: 13 },
    { week: "W4", mastery: 75, observations: 18 },
    { week: "W5", mastery: 76, observations: 23 },
    { week: "W6", mastery: 76, observations: 27 },
  ],
};

export interface DailyStudyPoint {
  day: string;
  minutes: number;
}

export const courseWeeklyStudy: Record<string, DailyStudyPoint[]> = {
  all: previewWeeklyStudy,
  cs229: [
    { day: "Mon", minutes: 40 },
    { day: "Tue", minutes: 55 },
    { day: "Wed", minutes: 25 },
    { day: "Thu", minutes: 70 },
    { day: "Fri", minutes: 45 },
    { day: "Sat", minutes: 85 },
    { day: "Sun", minutes: 30 },
  ],
  math240: [
    { day: "Mon", minutes: 25 },
    { day: "Tue", minutes: 35 },
    { day: "Wed", minutes: 15 },
    { day: "Thu", minutes: 45 },
    { day: "Fri", minutes: 25 },
    { day: "Sat", minutes: 50 },
    { day: "Sun", minutes: 15 },
  ],
  stat310: [
    { day: "Mon", minutes: 20 },
    { day: "Tue", minutes: 30 },
    { day: "Wed", minutes: 20 },
    { day: "Thu", minutes: 40 },
    { day: "Fri", minutes: 25 },
    { day: "Sat", minutes: 50 },
    { day: "Sun", minutes: 15 },
  ],
  cs242: [
    { day: "Mon", minutes: 10 },
    { day: "Tue", minutes: 20 },
    { day: "Wed", minutes: 0 },
    { day: "Thu", minutes: 20 },
    { day: "Fri", minutes: 15 },
    { day: "Sat", minutes: 25 },
    { day: "Sun", minutes: 10 },
  ],
};

export const courseWeeklyTargetHours: Record<string, number> = {
  all: 16,
  cs229: 6,
  math240: 4,
  stat310: 4,
  cs242: 2,
};

export interface EnrichedActivityItem extends ActivityItem {
  courseId: string;
  courseCode: string;
}

export const enrichedPreviewActivity: EnrichedActivityItem[] = [
  { ...previewActivity[0], courseId: "cs229", courseCode: "CS 229" },
  { ...previewActivity[1], courseId: "cs229", courseCode: "CS 229" },
  { ...previewActivity[2], courseId: "stat310", courseCode: "STAT 310" },
  { ...previewActivity[3], courseId: "math240", courseCode: "MATH 240" },
  {
    id: "a5",
    kind: "quiz",
    title: "Completed CS 242 drill",
    detail: "Raft Leader Election & Quorum Safety · 89%",
    when: "2026-12-02T15:45:00",
    courseId: "cs242",
    courseCode: "CS 242",
  },
];

/** Deterministic, non-overlapping SVG coordinates in a 1200 x 760 Knowledge Atlas viewBox. */
export interface AtlasRegion {
  courseId: string;
  code: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  labelAlign: "left" | "right";
}

export const ATLAS_VIEWBOX = { width: 1200, height: 760 } as const;

export const ATLAS_REGIONS: AtlasRegion[] = [
  {
    courseId: "cs229",
    code: "CS 229",
    title: "Machine Learning & Neural Networks",
    x: 28,
    y: 28,
    width: 544,
    height: 344,
    labelAlign: "left",
  },
  {
    courseId: "math240",
    code: "MATH 240",
    title: "Linear Algebra & Optimization",
    x: 628,
    y: 28,
    width: 544,
    height: 344,
    labelAlign: "right",
  },
  {
    courseId: "cs242",
    code: "CS 242",
    title: "Distributed Systems",
    x: 28,
    y: 412,
    width: 544,
    height: 320,
    labelAlign: "left",
  },
  {
    courseId: "stat310",
    code: "STAT 310",
    title: "Probability & Bayesian Inference",
    x: 628,
    y: 412,
    width: 544,
    height: 320,
    labelAlign: "right",
  },
];

export const ATLAS_POSITIONS: Record<string, { x: number; y: number }> = {
  // CS 229 (Top-Left: x 28..572, y 28..372)
  "computational-graphs": { x: 120, y: 116 },
  "reverse-mode-ad": { x: 298, y: 106 },
  "jacobian-chain-rule": { x: 472, y: 124 },
  "activation-functions": { x: 120, y: 226 },
  "vanishing-gradients": { x: 298, y: 226 },
  "residual-connections": { x: 472, y: 238 },
  "bias-variance": { x: 185, y: 324 },
  regularization: { x: 400, y: 324 },

  // MATH 240 (Top-Right: x 628..1172, y 28..372)
  eigendecomposition: { x: 732, y: 114 },
  svd: { x: 928, y: 108 },
  "low-rank": { x: 1086, y: 176 },
  "convex-optimization": { x: 724, y: 236 },
  "spectral-norm-bounds": { x: 916, y: 246 },
  "kkt-duality": { x: 822, y: 330 },

  // CS 242 (Bottom-Left: x 28..572, y 412..732)
  "leader-election": { x: 124, y: 526 },
  "raft-consensus": { x: 298, y: 506 },
  "quorum-replication": { x: 470, y: 526 },
  "vector-clocks": { x: 185, y: 654 },
  synchronization: { x: 392, y: 650 },

  // STAT 310 (Bottom-Right: x 628..1172, y 412..732)
  "expectation-maximization": { x: 724, y: 514 },
  "bayes-theorem": { x: 912, y: 502 },
  "conjugate-priors": { x: 1086, y: 522 },
  "mcmc-sampling": { x: 816, y: 654 },
  "posterior-updates": { x: 1022, y: 654 },
};

/** Additional high-signal recommendations and explicit target thresholds for Study Plan. */
export const extraPreviewRecommendations: Recommendation[] = [
  {
    id: "r5",
    priority: "high",
    courseId: "cs229",
    conceptId: "regularization",
    title: "Close Mastery Gap: Regularization & VC Dimension",
    reason:
      "Regularization & VC Dimension — Recommended because accuracy dropped to 49% over 6 observations (trending 60% → 49%).",
    objective: "Contrast L2 ridge penalties with VC generalization bounds on Lecture 06 notes",
    minutes: 25,
    action: "workspace",
  },
];

export const allPreviewRecommendations: Recommendation[] = [
  previewRecommendations[0], // r1: high (Conjugate Priors, 48%)
  extraPreviewRecommendations[0], // r5: high (Regularization, 49%)
  previewRecommendations[2], // r3: medium (Synchronization, 52%)
  previewRecommendations[1], // r2: medium (Residual Skip Connections, 64%)
  previewRecommendations[3], // r4: diagnostic (Expectation-Maximization, Unknown 1 obs)
];

export const RECOMMENDATION_TARGET_MASTERY: Record<string, number> = {
  r1: 75,
  r2: 80,
  r3: 75,
  r4: 70,
  r5: 70,
};

export interface MasteryGapTarget {
  id: string;
  label: string;
  sublabel: string;
  courseCode: string;
  conceptId?: string;
  current: number;
  target: number;
}

export const previewMasteryGapTargets: MasteryGapTarget[] = [
  {
    id: "gap-stat310",
    label: "STAT 310 Overall",
    sublabel: "Course calibrated average",
    courseCode: "STAT 310",
    current: 58,
    target: 70,
  },
  {
    id: "gap-conjugate",
    label: "Conjugate Priors",
    sublabel: "11 observations · High confidence gap",
    courseCode: "STAT 310",
    conceptId: "conjugate-priors",
    current: 48,
    target: 75,
  },
  {
    id: "gap-regularization",
    label: "Regularization & VC Dim.",
    sublabel: "6 observations · Moderate confidence",
    courseCode: "CS 229",
    conceptId: "regularization",
    current: 49,
    target: 70,
  },
  {
    id: "gap-sync",
    label: "Synchronization",
    sublabel: "5 observations · Trending down",
    courseCode: "CS 242",
    conceptId: "synchronization",
    current: 52,
    target: 75,
  },
  {
    id: "gap-residual",
    label: "Residual Skip Connections",
    sublabel: "7 observations · Developing",
    courseCode: "CS 229",
    conceptId: "residual-connections",
    current: 64,
    target: 80,
  },
];

export {
  previewCourses,
  previewWeeklyObjectives,
  previewCompletedThisWeek,
};
