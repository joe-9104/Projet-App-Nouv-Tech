import { z } from "zod";

/**
 * Official PFA Specification — Page 19 System B → System C JSON Contract.
 * System B (AI / Evaluation) emits this payload upon QCM completion so System C
 * (Learner Model & Gamification) can update per-concept mastery, history, XP,
 * streaks, and recommendations.
 */
export type ActivityType = "QCM";

export interface SystemBToCAnswerItem {
  question_id: string;
  concept_id: string;
  is_correct: boolean;
  points_obtained: number;
  points_max: number;
}

export interface SystemBToCActivityPayload {
  user_id: string;
  activity_id: string;
  activity_type: ActivityType;
  /** Normalized percentage score in [0, 100]. */
  score: number;
  total_questions: number;
  /** ISO-8601 UTC timestamp, e.g. "2026-10-18T14:30:00Z". */
  completed_at: string;
  document_id: string;
  answers: SystemBToCAnswerItem[];
}

export const systemBToCAnswerSchema = z
  .object({
    question_id: z.string().min(1, "question_id is required"),
    concept_id: z.string().min(1, "concept_id is required"),
    is_correct: z.boolean(),
    points_obtained: z.number().min(0),
    points_max: z.number().positive("points_max must be > 0"),
  })
  .refine((a) => a.points_obtained <= a.points_max, {
    message: "points_obtained cannot exceed points_max",
    path: ["points_obtained"],
  });

export const systemBToCActivityPayloadSchema = z
  .object({
    user_id: z.string().min(1, "user_id is required"),
    activity_id: z.string().min(1, "activity_id is required"),
    activity_type: z.literal("QCM"),
    score: z.number().min(0, "score must be >= 0").max(100, "score must be <= 100"),
    total_questions: z.number().int().positive("total_questions must be >= 1"),
    completed_at: z.string().datetime({ offset: true }),
    document_id: z.string().min(1, "document_id is required"),
    answers: z.array(systemBToCAnswerSchema).min(1, "answers must contain at least one item"),
  })
  .refine((p) => p.answers.length <= p.total_questions, {
    message: "answers length cannot exceed total_questions",
    path: ["answers"],
  });

