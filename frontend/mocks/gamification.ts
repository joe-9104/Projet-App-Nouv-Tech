import type {
  BadgeDto,
  CompanionEvolutionStage,
  GamificationSnapshot,
  WeeklyStreakDay,
} from "@/types/gamification";

export interface ProvisionalXpRule {
  source: "quiz" | "study_session" | "daily_goal" | "streak_milestone";
  label: string;
  amount: number;
  detail: string;
}

export const PROVISIONAL_XP_RULES: ProvisionalXpRule[] = [
  {
    source: "quiz",
    label: "Quiz completion",
    amount: 40,
    detail: "Verified concept-grounded evaluation submitted",
  },
  {
    source: "study_session",
    label: "Focused study",
    amount: 25,
    detail: "Sustained reading or workspace session (≥25 min)",
  },
  {
    source: "daily_goal",
    label: "Daily goal",
    amount: 20,
    detail: "Meeting your daily study duration target",
  },
  {
    source: "streak_milestone",
    label: "Streak milestone",
    amount: 50,
    detail: "Reaching 3-, 7-, or 14-day study cadence milestones",
  },
];

export const COMPANION_EVOLUTIONS: CompanionEvolutionStage[] = [
  {
    level: 1,
    title: "Hatchling Scribe",
    minXp: 0,
    description:
      "A young scholar owl bearing Athenia's single golden signal dot, ready to accompany your first study notes.",
    insignia: "Signal Dot Crest",
  },
  {
    level: 2,
    title: "Archive Fledgling",
    minXp: 250,
    description:
      "Fuller folded plumage and an archival scroll emblem marking steady reading habits across your courses.",
    insignia: "Scroll Emblem",
  },
  {
    level: 3,
    title: "Lantern Scholar",
    minXp: 600,
    description:
      "Equipped with precision spectacles and a soft golden lantern halo symbolizing calibrated concept review.",
    insignia: "Scholar Spectacles & Lantern Ring",
  },
  {
    level: 4,
    title: "Gilded Savant",
    minXp: 1200,
    description:
      "Crowned with geometric golden laurel arcs and a layered feathered mantle earned through deep mastery.",
    insignia: "Geometric Laurel Crown",
  },
  {
    level: 5,
    title: "Aegis Luminary",
    minXp: 2200,
    description:
      "Surrounded by a concentric golden astrolabe halo representing sustained, disciplined academic mastery.",
    insignia: "Concentric Astrolabe Halo",
  },
];

const BASE_BADGES: Omit<BadgeDto, "unlocked" | "unlockedAt" | "progressCurrent">[] = [
  {
    id: "badge-seven-day-cadence",
    title: "Seven-Day Cadence",
    description: "Sustained a full seven-day study rhythm without breaking momentum.",
    category: "consistency",
    requirement: "Maintain a 7-day study streak",
    icon: "flame",
    progressTarget: 7,
  },
  {
    id: "badge-first-evaluation",
    title: "First Evaluation",
    description: "Completed a concept-grounded quiz to begin calibrating your learner model.",
    category: "assessment",
    requirement: "Complete 1 concept quiz",
    icon: "award",
    progressTarget: 1,
  },
  {
    id: "badge-archive-curator",
    title: "Archive Curator",
    description: "Built a structured personal library by indexing course readings for grounded study.",
    category: "exploration",
    requirement: "Upload and index 3 course documents",
    icon: "compass",
    progressTarget: 3,
  },
  {
    id: "badge-lantern-scholar",
    title: "Lantern Scholar",
    description: "Guided Minerva to Evolution Stage 3 through consistent verified academic effort.",
    category: "progress",
    requirement: "Earn 600 total XP",
    icon: "sparkles",
    progressTarget: 600,
  },
  {
    id: "badge-concept-authority",
    title: "Concept Authority",
    description: "Demonstrated reliable comprehension across multiple core syllabus topics.",
    category: "mastery",
    requirement: "Reach High Mastery (≥80%, ≥3 observations) in 5 concepts",
    icon: "brain",
    progressTarget: 5,
  },
  {
    id: "badge-precision-analyst",
    title: "Precision Analyst",
    description: "Maintained high accuracy across repeated concept evaluations.",
    category: "assessment",
    requirement: "Score 85% or higher on 4 quizzes",
    icon: "target",
    progressTarget: 4,
  },
  {
    id: "badge-deep-focus-scholar",
    title: "Deep Focus Scholar",
    description: "Dedicated uninterrupted study blocks to reading and synthesis.",
    category: "consistency",
    requirement: "Complete 10 focused study sessions (≥30 min)",
    icon: "shield",
    progressTarget: 10,
  },
  {
    id: "badge-cross-course-synthesis",
    title: "Cross-Course Synthesis",
    description: "Developed calibrated mastery evidence across multiple academic subjects.",
    category: "mastery",
    requirement: "Calibrate mastery across 3 distinct courses",
    icon: "book",
    progressTarget: 3,
  },
];

const PREVIEW_WEEK: WeeklyStreakDay[] = [
  {
    dayShort: "Mon",
    dateIso: "2026-11-30",
    minutesStudied: 52,
    goalMinutes: 45,
    status: "completed",
  },
  {
    dayShort: "Tue",
    dateIso: "2026-12-01",
    minutesStudied: 30,
    goalMinutes: 45,
    status: "partial",
  },
  {
    dayShort: "Wed",
    dateIso: "2026-12-02",
    minutesStudied: 0,
    goalMinutes: 45,
    status: "missed",
  },
  {
    dayShort: "Thu",
    dateIso: "2026-12-03",
    minutesStudied: 48,
    goalMinutes: 45,
    status: "completed",
  },
  {
    dayShort: "Fri",
    dateIso: "2026-12-04",
    minutesStudied: 55,
    goalMinutes: 45,
    status: "completed",
  },
  {
    dayShort: "Sat",
    dateIso: "2026-12-05",
    minutesStudied: 35,
    goalMinutes: 45,
    status: "today",
  },
  {
    dayShort: "Sun",
    dateIso: "2026-12-06",
    minutesStudied: 0,
    goalMinutes: 45,
    status: "upcoming",
  },
];

const ZERO_HISTORY_WEEK: WeeklyStreakDay[] = [
  { dayShort: "Mon", dateIso: "2026-11-30", minutesStudied: 0, goalMinutes: 45, status: "upcoming" },
  { dayShort: "Tue", dateIso: "2026-12-01", minutesStudied: 0, goalMinutes: 45, status: "upcoming" },
  { dayShort: "Wed", dateIso: "2026-12-02", minutesStudied: 0, goalMinutes: 45, status: "upcoming" },
  { dayShort: "Thu", dateIso: "2026-12-03", minutesStudied: 0, goalMinutes: 45, status: "upcoming" },
  { dayShort: "Fri", dateIso: "2026-12-04", minutesStudied: 0, goalMinutes: 45, status: "upcoming" },
  { dayShort: "Sat", dateIso: "2026-12-05", minutesStudied: 0, goalMinutes: 45, status: "today" },
  { dayShort: "Sun", dateIso: "2026-12-06", minutesStudied: 0, goalMinutes: 45, status: "upcoming" },
];

export const previewGamificationSnapshot: GamificationSnapshot = {
  xp: {
    totalXp: 840,
    level: 3,
    levelTitle: "Lantern Scholar",
    currentLevelXp: 600,
    nextLevelXp: 1200,
    transactions: [
      {
        id: "xp-tx-1",
        source: "quiz",
        label: "Backpropagation & Chain Rule Quiz (88%)",
        amount: 40,
        createdAt: "2026-12-05T09:15:00Z",
        referenceId: "quiz-cs229-04",
      },
      {
        id: "xp-tx-2",
        source: "study_session",
        label: "Focused workspace session · CS 229 Lecture Notes",
        amount: 25,
        createdAt: "2026-12-04T19:40:00Z",
        referenceId: "session-118",
      },
      {
        id: "xp-tx-3",
        source: "daily_goal",
        label: "Daily study goal completed (55 / 45 min)",
        amount: 20,
        createdAt: "2026-12-04T19:42:00Z",
      },
      {
        id: "xp-tx-4",
        source: "streak_milestone",
        label: "Study cadence milestone · Sustained week recovery",
        amount: 50,
        createdAt: "2026-12-01T18:10:00Z",
      },
    ],
  },
  streak: {
    currentStreak: 3,
    longestStreak: 11,
    dailyGoalMinutes: 45,
    todayMinutes: 35,
    week: PREVIEW_WEEK,
  },
  companion: {
    name: "Minerva",
    species: "Scholar Owl",
    level: 3,
    title: "Lantern Scholar",
    mood: "focused",
    energy: 78,
    happiness: 84,
    focus: 88,
    message:
      "You recovered cleanly after Wednesday's pause. Ten more focused minutes today closes your 45-minute study goal.",
    lastInteractionAt: "2026-12-05T09:20:00Z",
  },
  badges: [
    {
      ...BASE_BADGES[0],
      unlocked: true,
      unlockedAt: "2026-11-21T17:30:00Z",
      progressCurrent: 7,
    },
    {
      ...BASE_BADGES[1],
      unlocked: true,
      unlockedAt: "2026-11-12T14:05:00Z",
      progressCurrent: 1,
    },
    {
      ...BASE_BADGES[2],
      unlocked: true,
      unlockedAt: "2026-11-16T11:20:00Z",
      progressCurrent: 3,
    },
    {
      ...BASE_BADGES[3],
      unlocked: true,
      unlockedAt: "2026-11-29T20:10:00Z",
      progressCurrent: 600,
    },
    {
      ...BASE_BADGES[4],
      unlocked: false,
      unlockedAt: null,
      progressCurrent: 3,
    },
    {
      ...BASE_BADGES[5],
      unlocked: false,
      unlockedAt: null,
      progressCurrent: 2,
    },
    {
      ...BASE_BADGES[6],
      unlocked: false,
      unlockedAt: null,
      progressCurrent: 7,
    },
    {
      ...BASE_BADGES[7],
      unlocked: false,
      unlockedAt: null,
      progressCurrent: 2,
    },
  ],
  recentEvents: [
    {
      id: "evt-1",
      kind: "level_up",
      title: "Minerva evolved to Lantern Scholar",
      detail: "Crossed 600 XP · Unlocked scholar spectacles and golden lantern halo.",
      occurredAt: "2026-11-29T20:10:00Z",
    },
    {
      id: "evt-2",
      kind: "badge_unlocked",
      title: "Lantern Scholar badge unlocked",
      detail: "Reached Evolution Stage 3 through verified quizzes and study blocks.",
      occurredAt: "2026-11-29T20:10:00Z",
    },
    {
      id: "evt-3",
      kind: "streak_milestone",
      title: "11-day personal best streak recorded",
      detail: "Longest uninterrupted daily study run this semester.",
      occurredAt: "2026-11-25T21:00:00Z",
    },
  ],
};

const DAY_SHORTS: WeeklyStreakDay["dayShort"][] = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
];

/**
 * Builds an honest zero-activity Monday–Sunday week anchored to the actual current date.
 * Past days with no logged activity are marked "upcoming" in zero-history mode so new
 * students are never shamed with "missed" days before their first session.
 */
export function buildCurrentZeroWeek(goalMinutes = 45): WeeklyStreakDay[] {
  const now = new Date();
  const jsDay = now.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
  const todayIdx = jsDay === 0 ? 6 : jsDay - 1;

  return DAY_SHORTS.map((dayShort, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return {
      dayShort,
      dateIso: `${yyyy}-${mm}-${dd}`,
      minutesStudied: 0,
      goalMinutes,
      status: idx === todayIdx ? "today" : "upcoming",
    };
  });
}

export function buildZeroHistoryGamificationSnapshot(): GamificationSnapshot {
  return {
    xp: {
      totalXp: 0,
      level: 1,
      levelTitle: "Hatchling Scribe",
      currentLevelXp: 0,
      nextLevelXp: 250,
      transactions: [],
    },
    streak: {
      currentStreak: 0,
      longestStreak: 0,
      dailyGoalMinutes: 45,
      todayMinutes: 0,
      week: buildCurrentZeroWeek(45),
    },
    companion: {
      name: "Minerva",
      species: "Scholar Owl",
      level: 1,
      title: "Hatchling Scribe",
      mood: "curious",
      energy: 100,
      happiness: 100,
      focus: 100,
      message:
        "Your learning journey starts here. Complete a quiz or study from an indexed PDF to begin earning verified XP and evolving together.",
      lastInteractionAt: null,
    },
    badges: BASE_BADGES.map((badge) => ({
      ...badge,
      unlocked: false,
      unlockedAt: null,
      progressCurrent: 0,
    })),
    recentEvents: [],
    completedActivitiesCount: 0,
  };
}

export const zeroHistoryGamificationSnapshot: GamificationSnapshot =
  buildZeroHistoryGamificationSnapshot();
