import type { Metadata } from "next";
import { AdminDashboardView } from "@/components/admin/admin-dashboard-view";
import { RequireAdmin } from "@/features/auth/guards";

export const metadata: Metadata = {
  title: "Admin Dashboard — Athenia",
  description: "Platform administration overview for users, concepts, proposals, and System C monitoring.",
};

export default function AdminDashboardPage() {
  return (
    <RequireAdmin>
      <AdminDashboardView />
    </RequireAdmin>
  );
}
