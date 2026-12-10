import type { Metadata } from "next";
import { ConceptsAdminView } from "@/components/concepts/concepts-admin-view";
import { RequireAdmin } from "@/features/auth/guards";

export const metadata: Metadata = {
  title: "Question-Concept Associations — Athenia",
  description: "Inspect and correct question-to-concept mappings and confidence levels.",
};

export default function ConceptAssociationsPage() {
  return (
    <RequireAdmin>
      <ConceptsAdminView initialTab="mappings" />
    </RequireAdmin>
  );
}
