import { NotIntegratedError } from "@/lib/api/errors";

/**
 * INTEGRATION PLACEHOLDER — System C Notifications Center.
 * Required endpoints:
 *   GET   /api/notifications/                 -> NotificationsPage
 *   PATCH /api/notifications/<id>/read/       -> { read: boolean }
 *   POST  /api/notifications/mark-all-read/   -> { updated: number }
 */
export const notificationsApi = {
  available: false as const,

  async list(): Promise<never> {
    throw new NotIntegratedError("Notifications feed", "GET /api/notifications/");
  },

  async setRead(_id: string, _read: boolean): Promise<never> {
    throw new NotIntegratedError("Notification read status", "PATCH /api/notifications/<id>/read/");
  },

  async markAllRead(): Promise<never> {
    throw new NotIntegratedError("Mark all notifications read", "POST /api/notifications/mark-all-read/");
  },
};

