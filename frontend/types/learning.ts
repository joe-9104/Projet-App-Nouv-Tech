/**
 * Learner-model domain types.
 *
 * IMPORTANT modelling rules (see Learning Analytics requirements):
 *  - `unknown` means "not enough observations" — it is NOT zero mastery.
 *  - `confidence` (how much evidence we have) is independent from `mastery`
 *    (how well the student performs). Never merge the two.
 */
export type MasteryState = "unknown" | "low" | "developing" | "high";
export type ConfidenceLevel = "insufficient" | "low" | "moderate" | "high";

export interface Course {
  id: string;
  code: string;
  title: string;
  semester: string;
  documentCount: number;
  conceptCount: number;
  masteredConcepts: number;
  /** 0–100 or null when there is not enough data. */
  mastery: number | null;
  lastActivity: string;
}

export interface Concept {
  id: string;
  name: string;
  courseId: string;
  /** Accuracy 0–100. null when unknown (too few observations). */
  accuracy: number | null;
  observations: number;
  confidence: ConfidenceLevel;
  related: string[];
  /** Recent accuracy samples, oldest → newest (0–100). May be empty. */
  recent: number[];
  lastPracticed: string | null;
}

export interface MasteryPoint {
  week: string;
  /** Average accuracy over concepts with enough observations; null = no data yet. */
  mastery: number | null;
  observations: number;
}

export interface ActivityItem {
  id: string;
  kind: "quiz" | "reading" | "ai" | "upload";
  title: string;
  detail: string;
  when: string;
}

export type Priority = "high" | "medium" | "diagnostic";

export interface Recommendation {
  id: string;
  priority: Priority;
  courseId: string;
  conceptId: string;
  title: string;
  reason: string;
  objective: string;
  minutes: number;
  action: "quiz" | "workspace" | "diagnostic";
}

export interface QuizQuestion {
  id: string;
  conceptId: string;
  concept: string;
  prompt: string;
  context?: string;
  options: { id: string; text: string; serverId?: string }[];
  correctId: string;
  explanation: string;
  source: { page: number; section: string };
  /** Id de la question côté backend (quiz généré par System B). */
  serverId?: number;
}

export interface Quiz {
  id: string;
  title: string;
  courseCode: string;
  documentTitle: string;
  timeLimitSeconds: number;
  questions: QuizQuestion[];
}
