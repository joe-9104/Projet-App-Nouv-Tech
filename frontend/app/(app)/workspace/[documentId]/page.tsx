import type { Metadata } from "next";
import { StudyWorkspaceShell } from "@/components/ai-workspace/study-workspace-shell";

export const metadata: Metadata = {
  title: "Study Workspace · Athenia",
  description: "Split-screen PDF reader with grounded AI retrieval and clickable citations.",
};

export default async function WorkspaceDocumentPage({
  params,
}: {
  params: Promise<{ documentId: string }>;
}) {
  const { documentId } = await params;
  return <StudyWorkspaceShell documentId={documentId} />;
}
