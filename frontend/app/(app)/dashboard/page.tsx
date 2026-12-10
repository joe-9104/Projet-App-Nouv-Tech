import type { Metadata } from "next";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";
import { RequireStudent } from "@/features/auth/guards";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <RequireStudent>
      <StudentDashboard />
    </RequireStudent>
  );
}
