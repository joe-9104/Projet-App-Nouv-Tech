import type { Metadata } from "next";
import { RequireStudent } from "@/features/auth/guards";
import { FocusModeProvider } from "@/components/focus/FocusModeProvider";
import { FocusModePage } from "@/components/focus/FocusModePage";

export const metadata: Metadata = {
  title: "Focus Mode",
};

export default function FocusPage() {
  return (
    <RequireStudent>
      <FocusModeProvider>
        <FocusModePage />
      </FocusModeProvider>
    </RequireStudent>
  );
}
