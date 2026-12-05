export type NotificationCategory =
  | "general"
  | "study_reminder"
  | "recommendation"
  | "quiz_result"
  | "xp_reward"
  | "level_up"
  | "badge_unlocked"
  | "streak_milestone"
  | "companion";

export interface NotificationDto {
  id: string;
  category: NotificationCategory;
  title: string;
  description: string;
  createdAt: string;
  read: boolean;
  href?: string;
  meta?: string;
}

export interface NotificationsPage {
  count: number;
  unread_count: number;
  results: NotificationDto[];
}

