export type CompanionEventType =
  | "quiz.completed"
  | "quiz.perfect_score"
  | "quiz.correct"
  | "quiz.incorrect"
  | "study.session.completed"
  | "study.goal.completed"
  | "streak.milestone"
  | "achievement.unlocked"
  | "companion.level_up"
  | "workspace.opened"
  | "user.returned"
  | "companion.rest";

export interface CompanionEventPayload {
  type: CompanionEventType;
  scorePercent?: number;
  correctCount?: number;
  totalQuestions?: number;
  xpEarned?: number;
  level?: number;
  badgeTitle?: string;
  streakDays?: number;
  concept?: string;
  customMessage?: string;
}

type Listener = (event: CompanionEventPayload) => void;

const listeners = new Set<Listener>();

/**
 * Centralized lightweight event bus so any learning surface (Quiz Center,
 * AI Study Workspace, Study Plan, Gamification) can trigger contextual
 * Athena reactions without duplicating state or business logic.
 */
export function emitCompanionEvent(event: CompanionEventPayload): void {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      // Never allow a companion listener to disrupt core learning flows
    }
  }
}

export function subscribeCompanionEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
