import type { ConfidenceLevel, MasteryState } from "./learning";
import type { SystemBToCActivityPayload } from "./system-b-to-c";

export interface LearnerConceptSummary {
  conceptId: string;
  name: string;
  courseCode: string;
  accuracy: number | null;
  observations: number;
  state: MasteryState;
  confidence: ConfidenceLevel;
}

export interface LearnerProfileSummary {
  totalEvaluations: number;
  /** Estimated from calibrated concepts (>=3 observations); null when zero history or all unknown. */
  estimatedMastery: number | null;
  calibratedConceptCount: number;
  totalConceptCount: number;
  strongConcepts: LearnerConceptSummary[];
  weakConcepts: LearnerConceptSummary[];
  latestActivityLabel: string | null;
  latestActivityAt: string | null;
  recentAverageScore: number | null;
}

export interface AssessmentHistoryRecord {
  id: string;
  title: string;
  courseId: string;
  courseCode: string;
  documentId: string;
  documentTitle: string;
  activityType: "QCM";
  score: number; // 0-100
  correctCount: number;
  totalQuestions: number;
  elapsedSeconds: number;
  completedAt: string;
  status: "completed";
  conceptsEvaluated: string[];
  /** Official Page-19 System B → C payload representation. */
  payload: SystemBToCActivityPayload;
  /** Link to full interactive QuizAttempt when available in local session store. */
  attemptId?: string;
  source: "local_session" | "preview_sample" | "server";
}

