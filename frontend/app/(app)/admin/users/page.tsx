import type { Metadata } from "next";
import { AdminUsersView } from "@/components/admin/admin-users-view";
import { RequireAdmin } from "@/features/auth/guards";

export const metadata: Metadata = {
  title: "User Management — Athenia",
  description: "Manage platform user accounts, active status, and administrator roles.",
};

export default function AdminUsersPage() {
  return (
    <RequireAdmin>
      <AdminUsersView />
    </RequireAdmin>
  );
}
