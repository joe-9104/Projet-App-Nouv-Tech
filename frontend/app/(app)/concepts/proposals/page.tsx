import type { Metadata } from "next";
import { ConceptsAdminView } from "@/components/concepts/concepts-admin-view";
import { RequireAdmin } from "@/features/auth/guards";

export const metadata: Metadata = {
  title: "Proposal Moderation — Athenia",
  description: "Review, approve, link, or reject pending LLM concept proposals.",
};

export default function ConceptProposalsPage() {
  return (
    <RequireAdmin>
      <ConceptsAdminView initialTab="proposals" />
    </RequireAdmin>
  );
}
