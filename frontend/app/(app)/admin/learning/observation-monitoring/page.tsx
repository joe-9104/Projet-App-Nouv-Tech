import type { Metadata } from "next";
import { ConceptsAdminView } from "@/components/concepts/concepts-admin-view";
import { RequireAdmin } from "@/features/auth/guards";

export const metadata: Metadata = {
  title: "Observation Monitoring — Athenia",
  description: "Monitor invalid or excluded learning observations across System C.",
};

export default function AdminObservationMonitoringPage() {
  return (
    <RequireAdmin>
      <ConceptsAdminView initialTab="rejected" />
    </RequireAdmin>
  );
}
