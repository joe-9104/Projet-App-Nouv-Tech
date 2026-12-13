export type FocusModeKind = "pomodoro" | "deep_work" | "custom";

export type FocusPhase = "setup" | "focusing" | "paused" | "completed" | "break";

export type FocusObjectiveCategory =
  | "study_course"
  | "read_document"
  | "revise_chapter"
  | "exam_prep"
  | "practice_quiz"
  | "personal_task";

export interface FocusObjective {
  category: FocusObjectiveCategory;
  subject: string;
  chapter: string;
  objectiveText: string;
  documentId?: string;
  documentName?: string;
}

export interface FocusSessionConfig {
  mode: FocusModeKind;
  focusMinutes: number;
  breakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
}

export interface FocusTimerSnapshot {
  clientSessionId: string;
  phase: FocusPhase;
  config: FocusSessionConfig;
  objective: FocusObjective;
  cycleCount: number;
  /** Epoch ms when the current active countdown started or resumed */
  startedAtMs: number | null;
  /** Epoch ms when the current countdown will reach 0 */
  targetEndMs: number | null;
  /** Remaining ms frozen while paused */
  pausedRemainingMs: number | null;
  /** Total duration ms of the current phase (focus or break) */
  totalDurationMs: number;
  /** Epoch ms when the overall focus session first began */
  sessionStartedAtIso: string | null;
  /** Confirmed XP awarded by backend for the last completed session, if any */
  lastAwardedXp: number | null;
  /** Whether the last completed session was persisted to backend */
  lastBackendSynced: boolean;
}

export interface FocusSessionRecord {
  id: string;
  clientSessionId: string;
  mode: FocusModeKind;
  subject: string;
  chapter: string;
  objective: string;
  category: FocusObjectiveCategory;
  documentId?: string;
  plannedMinutes: number;
  actualMinutes: number;
  status: "completed" | "cancelled";
  startedAt: string;
  completedAt: string;
  xpAwarded: number | null;
  backendSynced: boolean;
}

export interface FocusInsightsData {
  totalMinutesThisWeek: number;
  completedSessionsCount: number;
  mostStudiedSubject: string | null;
  averageDurationMinutes: number;
  activeDaysThisWeek: number;
  dailyBreakdown: {
    dayShort: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
    dateIso: string;
    minutes: number;
  }[];
}

export const OBJECTIVE_CATEGORIES: {
  id: FocusObjectiveCategory;
  label: string;
  placeholder: string;
}[] = [
  {
    id: "study_course",
    label: "Study a course",
    placeholder: "e.g., Understand critical sections and OpenMP reduction",
  },
  {
    id: "read_document",
    label: "Read a document",
    placeholder: "e.g., Annotate Chapter 3 proofs and key definitions",
  },
  {
    id: "revise_chapter",
    label: "Revise a chapter",
    placeholder: "e.g., Review eigenvalues, eigenvectors, and diagonalization",
  },
  {
    id: "exam_prep",
    label: "Prepare for an exam",
    placeholder: "e.g., Work through past midterm problems without notes",
  },
  {
    id: "practice_quiz",
    label: "Practice a quiz",
    placeholder: "e.g., Strengthen weak concepts before retaking the quiz",
  },
  {
    id: "personal_task",
    label: "Personal task",
    placeholder: "e.g., Draft lab report introduction and methodology",
  },
];

export const DEEP_WORK_PRESETS = [45, 60, 90] as const;

export const DEFAULT_FOCUS_CONFIG: FocusSessionConfig = {
  mode: "pomodoro",
  focusMinutes: 25,
  breakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
};

export const DEFAULT_FOCUS_OBJECTIVE: FocusObjective = {
  category: "study_course",
  subject: "",
  chapter: "",
  objectiveText: "",
};
