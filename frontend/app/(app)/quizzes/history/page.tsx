import type { Metadata } from "next";
import { QuizHistoryView } from "@/components/quizzes/quiz-history-view";

export const metadata: Metadata = {
  title: "Evaluation History — Athenia",
  description:
    "Review completed QCM attempts, inspect concept-level corrections, and verify System B → C scoring payloads.",
};

export default function QuizHistoryPage() {
  return <QuizHistoryView />;
}
