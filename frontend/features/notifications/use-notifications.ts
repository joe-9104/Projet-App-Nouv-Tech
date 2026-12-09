"use client";

import { useCallback } from "react";
import type { NotificationDto } from "@/types/notifications";

const EMPTY_LIST: NotificationDto[] = [];

export interface UseNotificationsResult {
  notifications: NotificationDto[];
  unreadCount: number;
  isZeroHistory: boolean;
  toggleRead: (id: string) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  isPreview: boolean;
}

/**
 * Production-honest notifications hook: never displays fabricated demo notifications.
 * Returns an empty list until the backend exposes GET /api/notifications/.
 */
export function useNotifications(): UseNotificationsResult {
  const noop = useCallback(() => {}, []);

  return {
    notifications: EMPTY_LIST,
    unreadCount: 0,
    isZeroHistory: true,
    toggleRead: noop,
    markRead: noop,
    markAllRead: noop,
    isPreview: false,
  };
}
