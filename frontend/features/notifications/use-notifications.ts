"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { buildPreviewNotifications } from "@/mocks/notifications";
import { useLearnerDataMode } from "@/features/analytics/use-data-mode";
import type { NotificationDto } from "@/types/notifications";

const STORAGE_KEY = "athenia.notifications.readOverrides.v1";
const CHANGE_EVENT = "athenia:notifications-change";

type ReadOverrides = Record<string, boolean>;

// Stable client base notifications anchored once on client init so timestamps stay consistent
// across re-renders while matching the user's current local day for Today / Yesterday / Earlier.
let clientBaseNotifications: NotificationDto[] | null = null;
function getBaseNotifications(): NotificationDto[] {
  if (!clientBaseNotifications) {
    clientBaseNotifications = buildPreviewNotifications(Date.now());
  }
  return clientBaseNotifications;
}

// Cached snapshot for useSyncExternalStore referential stability.
let cachedRawOverrides: string | null | undefined = undefined;
let cachedNotifications: NotificationDto[] = [];
const EMPTY_LIST: NotificationDto[] = [];

function readOverridesRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseOverrides(raw: string | null): ReadOverrides {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const clean: ReadOverrides = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v === "boolean") clean[k] = v;
      }
      return clean;
    }
  } catch {
    // Ignore malformed localStorage entries
  }
  return {};
}

function getClientSnapshot(): NotificationDto[] {
  const raw = readOverridesRaw();
  if (raw === cachedRawOverrides && cachedNotifications.length > 0) {
    return cachedNotifications;
  }
  cachedRawOverrides = raw;
  const overrides = parseOverrides(raw);
  cachedNotifications = getBaseNotifications().map((item) => ({
    ...item,
    read: typeof overrides[item.id] === "boolean" ? overrides[item.id] : item.read,
  }));
  return cachedNotifications;
}

function getServerSnapshot(): NotificationDto[] {
  return EMPTY_LIST;
}

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => callback();
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function writeOverrides(next: ReadOverrides): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota / privacy mode errors
  }
  // Invalidate cache immediately before dispatching so subscribers observe the fresh list.
  cachedRawOverrides = undefined;
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export interface UseNotificationsResult {
  notifications: NotificationDto[];
  unreadCount: number;
  isZeroHistory: boolean;
  toggleRead: (id: string) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  isPreview: true;
}

/**
 * Shared local preview store for Notifications Center and the topbar NotificationsMenu.
 * Uses `useSyncExternalStore` + `localStorage` so read/unread toggles stay instantly in sync
 * across the header dropdown, `/notifications`, and multiple browser tabs.
 *
 * Respects `useLearnerDataMode()`: in `zero-history` mode, returns an empty list so new
 * students never see fabricated reward or quiz notifications.
 */
export function useNotifications(): UseNotificationsResult {
  const { isZeroHistory } = useLearnerDataMode();
  const previewList = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  const notifications = isZeroHistory ? EMPTY_LIST : previewList;

  const unreadCount = useMemo(
    () => notifications.reduce((acc, item) => acc + (item.read ? 0 : 1), 0),
    [notifications],
  );

  const markRead = useCallback((id: string) => {
    const current = parseOverrides(readOverridesRaw());
    if (current[id] === true) return;
    writeOverrides({ ...current, [id]: true });
  }, []);

  const toggleRead = useCallback((id: string) => {
    const currentList = getClientSnapshot();
    const target = currentList.find((n) => n.id === id);
    if (!target) return;
    const current = parseOverrides(readOverridesRaw());
    writeOverrides({ ...current, [id]: !target.read });
  }, []);

  const markAllRead = useCallback(() => {
    const base = getBaseNotifications();
    const next: ReadOverrides = {};
    for (const item of base) {
      next[item.id] = true;
    }
    writeOverrides(next);
  }, []);

  return {
    notifications,
    unreadCount,
    isZeroHistory,
    toggleRead,
    markRead,
    markAllRead,
    isPreview: true,
  };
}
