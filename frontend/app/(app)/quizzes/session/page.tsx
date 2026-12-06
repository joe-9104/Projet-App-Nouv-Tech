import { Suspense } from "react";
import type { Metadata } from "next";
import { QuizSessionClient } from "@/components/quizzes/quiz-session-client";
import { Skeleton } from "@/components/ui/states";

export const metadata: Metadata = {
  title: "Quiz Session — Athenia",
  description:
    "Focused retrieval practice session with keyboard shortcuts, review flags, and concept-grounded evaluation.",
};

function QuizSessionFallback() {
  return (
    <div className="mx-auto w-full max-w-[760px] space-y-5 px-4 py-8 sm:px-6">
      <Skeleton className="h-24 rounded-xl" />
      <Skeleton className="h-10 rounded-lg" />
      <Skeleton className="h-[420px] rounded-xl" />
    </div>
  );
}

export default function QuizSessionPage() {
  return (
    <Suspense fallback={<QuizSessionFallback />}>
      <QuizSessionClient />
    </Suspense>
  );
}
