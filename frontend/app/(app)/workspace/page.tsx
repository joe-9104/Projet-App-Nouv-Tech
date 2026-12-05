import type { Metadata } from "next";
import { WorkspacePicker } from "@/components/ai-workspace/workspace-picker";

export const metadata: Metadata = {
  title: "AI Study Workspace · Athenia",
  description: "Open uploaded PDFs or the interactive CS 229 demo in Athenia's split-screen AI Study Workspace.",
};

export default function WorkspaceIndexPage() {
  return <WorkspacePicker />;
}
