export type CompanionEmotion =
  | "idle"
  | "happy"
  | "celebrating"
  | "sad"
  | "thinking"
  | "sleeping"
  | "encouraging"
  | "level_up";

export type CompanionSize = "sm" | "md";

export interface CompanionPreferences {
  enabled: boolean;
  animationsEnabled: boolean;
  messagesEnabled: boolean;
  size: CompanionSize;
  /** True when the user clicked the X close button on the floating widget */
  minimized: boolean;
}

export const DEFAULT_COMPANION_PREFS: CompanionPreferences = {
  enabled: true,
  animationsEnabled: true,
  messagesEnabled: true,
  size: "md",
  minimized: false,
};

export interface AthenaEvolutionStage {
  level: number;
  name: string;
  minXp: number;
  tagline: string;
}

export const ATHENA_EVOLUTIONS: AthenaEvolutionStage[] = [
  { level: 1, name: "Little Owl", minXp: 0, tagline: "Curious and ready for your first lesson" },
  { level: 2, name: "Curious Owl", minXp: 250, tagline: "Building a confident study rhythm" },
  { level: 3, name: "Scholar Owl", minXp: 600, tagline: "Equipped with golden scholar spectacles" },
  { level: 4, name: "Wise Owl", minXp: 1200, tagline: "Crowned with academic laurel mastery" },
  { level: 5, name: "Master Owl", minXp: 2200, tagline: "Surrounded by the golden astrolabe aura" },
];

export function getAthenaStage(level: number): AthenaEvolutionStage {
  const clamped = Math.max(1, Math.min(ATHENA_EVOLUTIONS.length, Math.round(level)));
  return ATHENA_EVOLUTIONS[clamped - 1] ?? ATHENA_EVOLUTIONS[0];
}

export const EMOTION_LABEL: Record<CompanionEmotion, string> = {
  idle: "Ready",
  happy: "Happy",
  celebrating: "Celebrating",
  sad: "Supportive",
  thinking: "Thinking",
  sleeping: "Resting",
  encouraging: "Encouraging",
  level_up: "Level Up!",
};

export const EMOTION_DEFAULT_MESSAGE: Record<CompanionEmotion, string> = {
  idle: "Hello! Ready for another productive study session?",
  happy: "Wonderful! You're making progress!",
  celebrating: "Amazing achievement! Your hard work is paying off!",
  sad: "Don't worry. Every mistake is an opportunity to learn.",
  thinking: "Let's figure this out together!",
  sleeping: "Taking a break is part of learning.",
  encouraging: "You're getting closer. Let's try another approach!",
  level_up: "A new level! Your learning journey keeps evolving.",
};
