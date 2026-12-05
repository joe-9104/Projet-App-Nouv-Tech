import type {
  ActiveQuizPayload,
  BankQuestion,
  CourseLectureMaterial,
  CuratedAssessmentPreset,
  QuestionCount,
  QuestionTypeId,
  QuizDifficulty,
} from "./quiz-types";
import { DIFFICULTY_META } from "./quiz-types";
import { QUESTION_BANK } from "./question-bank";
import { previewConcepts, previewCourses } from "@/mocks/learning";

export const COURSE_LECTURE_MATERIALS: CourseLectureMaterial[] = [
  {
    id: "demo-cs229-lec08",
    courseId: "cs229",
    courseCode: "CS 229",
    title: "Lecture 08 · Backpropagation, Jacobian Flow & Residual Nets",
    workspaceId: "demo-cs229",
    pageCount: 22,
    chapters: [
      {
        id: "all",
        label: "Full lecture coverage (§1 – §5)",
        sectionRange: "§1 – §5",
        pageRange: "pp. 4–20",
        conceptIds: [
          "computational-graphs",
          "reverse-mode-ad",
          "jacobian-chain-rule",
          "vanishing-gradients",
          "residual-connections",
          "activation-functions",
        ],
      },
      {
        id: "cs229-ch1",
        label: "§1–2 · Computational Graphs & Reverse-Mode AD",
        sectionRange: "§1 – §2",
        pageRange: "pp. 4–10",
        conceptIds: ["computational-graphs", "reverse-mode-ad"],
      },
      {
        id: "cs229-ch2",
        label: "§3–4 · Jacobian Conditioning & Vanishing Gradients",
        sectionRange: "§3 – §4",
        pageRange: "pp. 11–15",
        conceptIds: ["jacobian-chain-rule", "vanishing-gradients", "activation-functions"],
      },
      {
        id: "cs229-ch3",
        label: "§5 · Residual Skip Connections & Identity Paths",
        sectionRange: "§5",
        pageRange: "pp. 15–19",
        conceptIds: ["residual-connections", "jacobian-chain-rule"],
      },
    ],
  },
  {
    id: "demo-cs229-lec07",
    courseId: "cs229",
    courseCode: "CS 229",
    title: "Lecture 07 · Generalization, Regularization & VC Theory",
    workspaceId: "demo-cs229",
    pageCount: 18,
    chapters: [
      {
        id: "all",
        label: "Full lecture coverage (§1 – §4)",
        sectionRange: "§1 – §4",
        pageRange: "pp. 2–17",
        conceptIds: ["regularization", "bias-variance"],
      },
      {
        id: "cs229-reg1",
        label: "§1–2 · Structural Risk & VC Dimension Bounds",
        sectionRange: "§1 – §2",
        pageRange: "pp. 2–9",
        conceptIds: ["regularization"],
      },
      {
        id: "cs229-reg2",
        label: "§3–4 · Bias–Variance Decomposition & Ridge Penalty",
        sectionRange: "§3 – §4",
        pageRange: "pp. 10–17",
        conceptIds: ["bias-variance", "regularization"],
      },
    ],
  },
  {
    id: "demo-math240-lec05",
    courseId: "math240",
    courseCode: "MATH 240",
    title: "Lecture 05 · SVD, Spectral Theory & Convex Conditioning",
    workspaceId: "demo-math240",
    pageCount: 24,
    chapters: [
      {
        id: "all",
        label: "Full lecture coverage (§1 – §4)",
        sectionRange: "§1 – §4",
        pageRange: "pp. 3–23",
        conceptIds: ["svd", "low-rank", "eigendecomposition", "convex-optimization"],
      },
      {
        id: "math240-ch1",
        label: "§1–2 · Singular Value Decomposition & Eckart–Young",
        sectionRange: "§1 – §2",
        pageRange: "pp. 3–13",
        conceptIds: ["svd", "low-rank"],
      },
      {
        id: "math240-ch2",
        label: "§3–4 · Spectral Theorem & Convex Hessian Conditioning",
        sectionRange: "§3 – §4",
        pageRange: "pp. 14–23",
        conceptIds: ["eigendecomposition", "convex-optimization"],
      },
    ],
  },
  {
    id: "demo-stat310-lec04",
    courseId: "stat310",
    courseCode: "STAT 310",
    title: "Chapter 04 · Conjugate Families, Posterior Updates & EM",
    workspaceId: "demo-stat310",
    pageCount: 26,
    chapters: [
      {
        id: "all",
        label: "Full chapter coverage (§4.1 – §4.5)",
        sectionRange: "§4.1 – §4.5",
        pageRange: "pp. 52–76",
        conceptIds: ["bayes-theorem", "conjugate-priors", "posterior-updates", "expectation-maximization"],
      },
      {
        id: "stat310-ch1",
        label: "§4.1–4.3 · Beta–Binomial & Normal–Normal Conjugacy",
        sectionRange: "§4.1 – §4.3",
        pageRange: "pp. 52–65",
        conceptIds: ["bayes-theorem", "conjugate-priors", "posterior-updates"],
      },
      {
        id: "stat310-ch2",
        label: "§4.4–4.5 · Latent Variables & Expectation–Maximization",
        sectionRange: "§4.4 – §4.5",
        pageRange: "pp. 66–76",
        conceptIds: ["expectation-maximization", "posterior-updates"],
      },
    ],
  },
  {
    id: "demo-cs242-lec06",
    courseId: "cs242",
    courseCode: "CS 242",
    title: "Paper Notes 06 · Raft Consensus, Logical Clocks & Ordering",
    workspaceId: "demo-cs242",
    pageCount: 20,
    chapters: [
      {
        id: "all",
        label: "Full module coverage (§1 – §5)",
        sectionRange: "§1 – §5",
        pageRange: "pp. 2–19",
        conceptIds: ["raft-consensus", "leader-election", "synchronization", "vector-clocks"],
      },
      {
        id: "cs242-ch1",
        label: "§1–3 · Raft Leader Election, Log Matching & Safety",
        sectionRange: "§1 – §3",
        pageRange: "pp. 2–11",
        conceptIds: ["raft-consensus", "leader-election"],
      },
      {
        id: "cs242-ch2",
        label: "§4–5 · Happens-Before Synchronization & Vector Clocks",
        sectionRange: "§4 – §5",
        pageRange: "pp. 12–19",
        conceptIds: ["synchronization", "vector-clocks"],
      },
    ],
  },
];

export const CURATED_ASSESSMENT_PRESETS: CuratedAssessmentPreset[] = [
  {
    id: "preset-stat310-conjugate",
    title: "Conjugate Priors & Posterior Updates",
    subtitle: "Chapter 04 · Beta–Binomial, Dirichlet & predictive distributions",
    courseId: "stat310",
    courseCode: "STAT 310",
    documentId: "demo-stat310-lec04",
    chapterId: "stat310-ch1",
    conceptIds: ["conjugate-priors", "posterior-updates"],
    questionCount: 5,
    difficulty: "exam",
    questionTypes: ["single-qcm", "conceptual-derivation"],
    estimatedMinutes: 8,
    priority: "high",
    reason: "Low mastery (48%) over 11 observations — recurring errors on hyperparameter updates.",
  },
  {
    id: "preset-cs229-backprop",
    title: "Backpropagation & Gradient Flow",
    subtitle: "Lecture 08 · Jacobian products, vanishing norms & skip connections",
    courseId: "cs229",
    courseCode: "CS 229",
    documentId: "demo-cs229-lec08",
    chapterId: "all",
    conceptIds: ["jacobian-chain-rule", "vanishing-gradients", "residual-connections"],
    questionCount: 8,
    difficulty: "exam",
    questionTypes: ["single-qcm", "conceptual-derivation"],
    estimatedMinutes: 12,
    priority: "medium",
    reason: "Developing mastery (64%) on Residual Skip Connections; missed 2 items in last drill.",
    lastScorePercent: 80,
    lastAttemptId: "sample-attempt-cs229",
  },
  {
    id: "preset-cs242-raft-sync",
    title: "Raft Safety, Synchronization & Vector Clocks",
    subtitle: "Paper Notes 06 · Leader completeness, happens-before & causal ordering",
    courseId: "cs242",
    courseCode: "CS 242",
    documentId: "demo-cs242-lec06",
    chapterId: "all",
    conceptIds: ["synchronization", "vector-clocks", "raft-consensus"],
    questionCount: 5,
    difficulty: "exam",
    questionTypes: ["single-qcm", "multi-select"],
    estimatedMinutes: 8,
    priority: "medium",
    reason: "Synchronization trending down (52%); Vector Clocks has 0 observations.",
  },
  {
    id: "preset-stat310-em-diag",
    title: "Baseline Diagnostic: Expectation–Maximization",
    subtitle: "Chapter 04 (§4.4–4.5) · ELBO decomposition, E-step & M-step monotonicity",
    courseId: "stat310",
    courseCode: "STAT 310",
    documentId: "demo-stat310-lec04",
    chapterId: "stat310-ch2",
    conceptIds: ["expectation-maximization", "posterior-updates"],
    questionCount: 5,
    difficulty: "foundational",
    questionTypes: ["single-qcm", "conceptual-derivation"],
    estimatedMinutes: 7,
    priority: "diagnostic",
    reason: "Unknown mastery — only 1 observation recorded (< 3 threshold). Calibrate your baseline.",
  },
];

export function getMaterialsForCourse(courseId: string): CourseLectureMaterial[] {
  return COURSE_LECTURE_MATERIALS.filter((m) => m.courseId === courseId);
}

export interface BuildQuizInput {
  courseId: string;
  documentId: string;
  documentTitle: string;
  workspaceId: string;
  chapterId: string;
  chapterLabel: string;
  conceptIds: string[];
  count: QuestionCount;
  difficulty: QuizDifficulty;
  questionTypes: QuestionTypeId[];
  customTitle?: string;
  realDocumentMeta?: {
    id: string;
    originalFilename: string;
  };
}

/**
 * Deterministically scores and selects the best-matching questions from QUESTION_BANK
 * for the requested course, concepts, chapter, difficulty, and question types.
 */
export function buildCalibratedQuiz(input: BuildQuizInput): ActiveQuizPayload {
  const course = previewCourses.find((c) => c.id === input.courseId) ?? previewCourses[0];
  const courseQuestions = QUESTION_BANK.filter((q) => q.courseId === course.id);
  const conceptSet = new Set(input.conceptIds);
  const typeSet = new Set(input.questionTypes);

  const scored = courseQuestions.map((q, index) => {
    let score = 0;
    if (conceptSet.has(q.conceptId)) score += 100;
    if (input.chapterId !== "all" && q.chapterId === input.chapterId) score += 35;
    if (q.documentId === input.documentId) score += 20;
    if (typeSet.has(q.questionType)) score += 18;
    if (q.difficulty === input.difficulty) score += 12;
    return { q, score, index };
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);

  // Balance representation across selected concepts first so every chosen concept gets tested
  const picked: BankQuestion[] = [];
  const usedIds = new Set<string>();

  if (input.conceptIds.length > 0) {
    let pass = 0;
    while (picked.length < input.count && pass < 5) {
      let addedInPass = false;
      for (const cid of input.conceptIds) {
        if (picked.length >= input.count) break;
        const candidate = scored.find((item) => item.q.conceptId === cid && !usedIds.has(item.q.id));
        if (candidate) {
          picked.push(candidate.q);
          usedIds.add(candidate.q.id);
          addedInPass = true;
        }
      }
      if (!addedInPass) break;
      pass += 1;
    }
  }

  // Fill any remaining slots from highest-scoring questions in the same course
  for (const item of scored) {
    if (picked.length >= input.count) break;
    if (!usedIds.has(item.q.id)) {
      picked.push(item.q);
      usedIds.add(item.q.id);
    }
  }

  // Fallback across entire bank only if a course had fewer than count questions (never happens with 10+ per course)
  if (picked.length < input.count) {
    for (const q of QUESTION_BANK) {
      if (picked.length >= input.count) break;
      if (!usedIds.has(q.id)) {
        picked.push(q);
        usedIds.add(q.id);
      }
    }
  }

  // Derive a crisp academic title if not explicitly supplied
  let title = input.customTitle;
  if (!title) {
    const names = input.conceptIds
      .map((id) => previewConcepts.find((c) => c.id === id)?.name)
      .filter((n): n is string => Boolean(n));
    if (names.length === 1) {
      title = `${names[0]} — Targeted Drill`;
    } else if (names.length === 2) {
      title = `${names[0]} & ${names[1]}`;
    } else if (names.length > 2) {
      title = `${names[0]}, ${names[1]} +${names.length - 2} more`;
    } else {
      title = `${course.code} Comprehensive Assessment`;
    }
  }

  const secondsPerQ = DIFFICULTY_META[input.difficulty].secondsPerQuestion;
  const timeLimitSeconds = Math.round((picked.length * secondsPerQ) / 30) * 30;

  return {
    id: `quiz-${course.id}-${Date.now()}`,
    title,
    courseId: course.id,
    courseCode: course.code,
    documentId: input.documentId,
    documentTitle: input.documentTitle,
    workspaceId: input.workspaceId,
    chapterId: input.chapterId,
    chapterLabel: input.chapterLabel,
    difficulty: input.difficulty,
    questionTypes: input.questionTypes,
    targetConceptIds: input.conceptIds,
    timeLimitSeconds,
    isPreviewData: true,
    realDocumentMeta: input.realDocumentMeta,
    questions: picked,
  };
}
