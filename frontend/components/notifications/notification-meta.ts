import {
  Award,
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  HeartHandshake,
  Sparkles,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { BadgeProps } from "@/components/ui/badge";
import type { NotificationCategory } from "@/types/notifications";

export type NotificationFilterTab = "all" | "unread" | "rewards" | "study";

export interface NotificationCategoryMeta {
  label: string;
  shortLabel: string;
  group: "rewards" | "study";
  tone: NonNullable<BadgeProps["tone"]>;
  icon: LucideIcon;
  iconSurfaceClass: string;
}

export const NOTIFICATION_CATEGORY_ORDER: NotificationCategory[] = [
  "quiz_result",
  "recommendation",
  "study_reminder",
  "xp_reward",
  "level_up",
  "badge_unlocked",
  "streak_milestone",
  "companion",
  "general",
];

export const NOTIFICATION_CATEGORY_META: Record<NotificationCategory, NotificationCategoryMeta> = {
  general: {
    label: "General update",
    shortLabel: "General",
    group: "study",
    tone: "neutral",
    icon: Bell,
    iconSurfaceClass: "border-line bg-surface-2 text-fg-2",
  },
  study_reminder: {
    label: "Study reminder",
    shortLabel: "Reminder",
    group: "study",
    tone: "info",
    icon: Clock,
    iconSurfaceClass: "border-[#d5deef] bg-info-bg text-info-ink",
  },
  recommendation: {
    label: "Recommendation",
    shortLabel: "Study plan",
    group: "study",
    tone: "warning",
    icon: Sparkles,
    iconSurfaceClass: "border-[#f1dfb6] bg-warning-bg text-warning-ink",
  },
  quiz_result: {
    label: "Quiz result",
    shortLabel: "Quiz result",
    group: "study",
    tone: "success",
    icon: CheckCircle2,
    iconSurfaceClass: "border-[#cfe6de] bg-success-bg text-success",
  },
  xp_reward: {
    label: "XP reward",
    shortLabel: "XP",
    group: "rewards",
    tone: "gold",
    icon: Zap,
    iconSurfaceClass: "border-gold-line bg-gold-tint text-gold-ink",
  },
  level_up: {
    label: "Level up",
    shortLabel: "Level up",
    group: "rewards",
    tone: "gold",
    icon: TrendingUp,
    iconSurfaceClass: "border-gold-line bg-gold-tint text-gold-ink",
  },
  badge_unlocked: {
    label: "Badge unlocked",
    shortLabel: "Badge",
    group: "rewards",
    tone: "gold",
    icon: Award,
    iconSurfaceClass: "border-gold-line bg-gold-tint text-gold-ink",
  },
  streak_milestone: {
    label: "Streak milestone",
    shortLabel: "Streak",
    group: "rewards",
    tone: "warning",
    icon: Flame,
    iconSurfaceClass: "border-[#f1dfb6] bg-warning-bg text-warning-ink",
  },
  companion: {
    label: "Companion",
    shortLabel: "Companion",
    group: "rewards",
    tone: "dark",
    icon: HeartHandshake,
    iconSurfaceClass: "border-ink/15 bg-ink text-gold",
  },
};

export type ChronologicalGroupKey = "today" | "yesterday" | "earlier";

export const CHRONOLOGICAL_GROUP_LABEL: Record<ChronologicalGroupKey, string> = {
  today: "Today",
  yesterday: "Yesterday",
  earlier: "Earlier",
};

export function getChronologicalGroup(isoDate: string, nowMs = Date.now()): ChronologicalGroupKey {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "earlier";
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  const time = date.getTime();
  if (time >= startOfToday) return "today";
  if (time >= startOfYesterday) return "yesterday";
  return "earlier";
}
