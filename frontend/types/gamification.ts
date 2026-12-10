export type BadgeCategory =
  | "consistency"
  | "assessment"
  | "mastery"
  | "exploration"
  | "progress";

export type CompanionMood = "focused" | "energized" | "resting" | "celebrating" | "curious";

export type CompanionActionType = "encourage" | "train" | "rest" | "celebrate";

export interface CompanionEvolutionStage {
  level: number;
  title: string;
  minXp: number;
  description: string;
  insignia: string;
}

export interface CompanionState {
  name: string;
  species: string;
  level: number;
  title: string;
  mood: CompanionMood;
  energy: number; // 0-100
  happiness: number; // 0-100
  focus: number; // 0-100
  message: string;
  lastInteractionAt: string | null;
}

export interface XpTransaction {
  id: string;
  source: "quiz" | "study_session" | "daily_goal" | "streak_milestone";
  label: string;
  amount: number;
  createdAt: string;
  referenceId?: string;
}

export interface UserXpState {
  totalXp: number;
  level: number;
  levelTitle: string;
  currentLevelXp: number;
  nextLevelXp: number;
  transactions: XpTransaction[];
}

export interface WeeklyStreakDay {
  dayShort: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
  dateIso: string;
  minutesStudied: number;
  goalMinutes: number;
  status: "completed" | "partial" | "missed" | "today" | "upcoming";
}

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  dailyGoalMinutes: number;
  todayMinutes: number;
  week: WeeklyStreakDay[];
}

export interface BadgeDto {
  id: string;
  title: string;
  description: string;
  category: BadgeCategory;
  requirement: string;
  icon: "flame" | "award" | "brain" | "compass" | "sparkles" | "target" | "book" | "shield";
  unlocked: boolean;
  unlockedAt: string | null;
  progressCurrent: number;
  progressTarget: number;
}

export interface AchievementEvent {
  id: string;
  kind: "badge_unlocked" | "level_up" | "streak_milestone";
  title: string;
  detail: string;
  occurredAt: string;
}

export interface GamificationSnapshot {
  xp: UserXpState;
  streak: StreakState;
  companion: CompanionState;
  badges: BadgeDto[];
  recentEvents: AchievementEvent[];
  completedActivitiesCount?: number;
}

export type GamificationLoadState =
  | "loading"
  | "live"
  | "zero_activity"
  | "backend_unavailable"
  | "unauthenticated"
  | "network_error";

