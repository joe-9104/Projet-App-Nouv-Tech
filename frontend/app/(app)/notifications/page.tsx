import type { Metadata } from "next";
import { NotificationsCenter } from "@/components/notifications/notifications-center";

export const metadata: Metadata = {
  title: "Notifications — Athenia",
  description:
    "View graded quiz notifications, priority study reminders, mastery alerts, and XP or badge milestones.",
};

export default function NotificationsPage() {
  return <NotificationsCenter />;
}
