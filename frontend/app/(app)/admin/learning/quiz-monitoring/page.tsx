import type { Metadata } from "next";
import { QuizMonitoringView } from "@/components/admin/quiz-monitoring-view";
import { RequireAdmin } from "@/features/auth/guards";

export const metadata: Metadata = {
  title: "Quiz Monitoring — Athenia",
  description: "Monitor student quizzes and inspect Module B concept_label vs Module C resolution.",
};

export default function AdminQuizMonitoringPage() {
  return (
    <RequireAdmin>
      <QuizMonitoringView />
    </RequireAdmin>
  );
}
