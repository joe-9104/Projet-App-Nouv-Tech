import type { QuizQuestion } from "@/types/learning";

export type QuestionCount = 5 | 8 | 10;
export type QuizDifficulty = "foundational" | "exam" | "research";
export type QuestionTypeId = "single-qcm" | "conceptual-derivation" | "multi-select";

export interface CourseChapter {
  id: string;
  label: string;
  sectionRange: string;
  pageRange: string;
  conceptIds: string[];
}

export interface CourseLectureMaterial {
  id: string;
  courseId: string;
  courseCode: string;
  title: string;
  workspaceId: string;
  pageCount: number;
  chapters: CourseChapter[];
}

export interface BankQuestion extends QuizQuestion {
  courseId: string;
  courseCode: string;
  documentId: string;
  documentTitle: string;
  workspaceId: string;
  chapterId: string;
  difficulty: QuizDifficulty;
  questionType: QuestionTypeId;
}

export interface ActiveQuizPayload {
  id: string;
  title: string;
  courseId: string;
  courseCode: string;
  documentId: string;
  documentTitle: string;
  workspaceId: string;
  chapterId: string;
  chapterLabel: string;
  difficulty: QuizDifficulty;
  questionTypes: QuestionTypeId[];
  targetConceptIds: string[];
  timeLimitSeconds: number;
  isPreviewData: boolean;
  /** Populated when the student selected one of their real uploaded PDFs from GET /api/documents/. */
  realDocumentMeta?: {
    id: string;
    originalFilename: string;
  };
  questions: BankQuestion[];
}

export interface ActiveQuizSession {
  quiz: ActiveQuizPayload;
  answers: Record<string, string>;
  checkedQuestions: Record<string, boolean>;
  flaggedIds: string[];
  currentIndex: number;
  startedAt: number;
  remainingSeconds: number;
  instantCheckEnabled: boolean;
}

export interface CompletedQuizAttempt {
  id: string;
  quiz: ActiveQuizPayload;
  answers: Record<string, string>;
  flaggedIds: string[];
  completedAt: string;
  durationSeconds: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  totalCount: number;
  scorePercent: number;
  isSample?: boolean;
}

export interface CuratedAssessmentPreset {
  id: string;
  title: string;
  subtitle: string;
  courseId: string;
  courseCode: string;
  documentId: string;
  chapterId: string;
  conceptIds: string[];
  questionCount: QuestionCount;
  difficulty: QuizDifficulty;
  questionTypes: QuestionTypeId[];
  estimatedMinutes: number;
  priority: "high" | "medium" | "diagnostic";
  reason: string;
  lastScorePercent?: number;
  lastAttemptId?: string;
}

export const DIFFICULTY_META: Record<
  QuizDifficulty,
  { label: string; short: string; secondsPerQuestion: number; description: string }
> = {
  foundational: {
    label: "Foundational",
    short: "Foundational",
    secondsPerQuestion: 75,
    description: "Core definitions, direct mechanisms, and conceptual recall.",
  },
  exam: {
    label: "University Exam",
    short: "Exam",
    secondsPerQuestion: 90,
    description: "Midterm & final rigor with multi-step analytical distractors.",
  },
  research: {
    label: "Research / Hard",
    short: "Research",
    secondsPerQuestion: 115,
    description: "Edge cases, asymptotic conditioning, and proof-level reasoning.",
  },
};

export const QUESTION_TYPE_META: Record<
  QuestionTypeId,
  { label: string; badge: string; description: string }
> = {
  "single-qcm": {
    label: "Single-choice QCM",
    badge: "Single QCM",
    description: "Four-option discrimination with one exact answer",
  },
  "conceptual-derivation": {
    label: "Conceptual + Derivation",
    badge: "Derivation",
    description: "Symbolic gradients, posteriors, or matrix identities",
  },
  "multi-select": {
    label: "Multiple-select",
    badge: "Multi-proposition",
    description: "Composite statements (I, II, III) testing joint conditions",
  },
};
