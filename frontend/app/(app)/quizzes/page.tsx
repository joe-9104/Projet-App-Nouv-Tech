import { Suspense } from "react";
import type { Metadata } from "next";
import {
  QuizCenterClient,
  type QuizCenterInitialParams,
} from "@/components/quizzes/quiz-center-client";
import { Skeleton } from "@/components/ui/states";

export const metadata: Metadata = {
  title: "Quiz Center — Athenia",
  description:
    "Configure concept-grounded assessments from your course materials, practice retrieval, and calibrate mastery confidence.",
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstString(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) return value.trim();
  if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim().length > 0) {
    return value[0].trim();
  }
  return undefined;
}

function QuizCenterFallback() {
  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-40" />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-[520px] rounded-xl lg:col-span-7" />
        <Skeleton className="h-[460px] rounded-xl lg:col-span-5" />
      </div>
    </div>
  );
}

export default async function QuizzesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const resolved = await searchParams;

  const initialParams: QuizCenterInitialParams = {
    courseId: firstString(resolved.courseId) ?? firstString(resolved.course),
    conceptId: firstString(resolved.conceptId) ?? firstString(resolved.concept),
    documentId: firstString(resolved.documentId) ?? firstString(resolved.document),
    difficulty: firstString(resolved.difficulty),
    count: firstString(resolved.count),
  };

  return (
    <Suspense fallback={<QuizCenterFallback />}>
      <QuizCenterClient initialParams={initialParams} />
    </Suspense>
  );
}
