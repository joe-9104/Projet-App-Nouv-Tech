import { Suspense } from "react";
import type { Metadata } from "next";
import { QuizResultsClient } from "@/components/quizzes/quiz-results-client";
import { Skeleton } from "@/components/ui/states";

export const metadata: Metadata = {
  title: "Quiz Results Report — Athenia",
  description:
    "Inspect concept-level performance, calibrated mastery evidence, grounded error explanations, and recommended next study actions.",
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstString(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) return value.trim();
  if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim().length > 0) {
    return value[0].trim();
  }
  return undefined;
}

function QuizResultsFallback() {
  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <Skeleton className="h-14 w-80" />
      <Skeleton className="h-52 rounded-xl" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}

export default async function QuizResultsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const resolved = await searchParams;
  const attemptId = firstString(resolved.attemptId);

  return (
    <Suspense fallback={<QuizResultsFallback />}>
      <QuizResultsClient initialAttemptId={attemptId} />
    </Suspense>
  );
}
