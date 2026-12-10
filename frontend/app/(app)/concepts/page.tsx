import type { Metadata } from "next";
import { ConceptsAdminView } from "@/components/concepts/concepts-admin-view";
import { RequireAdmin } from "@/features/auth/guards";

export const metadata: Metadata = {
  title: "Concept Catalog & Moderation — Athenia",
  description: "Manage pedagogical concepts, moderate LLM proposals, and inspect question-concept mappings.",
};

export default function ConceptsPage() {
  return (
    <RequireAdmin>
      <ConceptsAdminView initialTab="catalog" />
    </RequireAdmin>
  );
}
