import type { Metadata } from "next";
import { StudyPlanView } from "@/components/study-plan/study-plan-view";

export const metadata: Metadata = {
  title: "Personalized Study Plan — Athenia",
  description:
    "Prioritized study path targeting low-mastery and uncalibrated concepts, paired with weekly objectives and mastery gap goals.",
};

export default async function StudyPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  const resolved = await searchParams;
  const initialCourseId =
    typeof resolved.course === "string" ? resolved.course : undefined;

  return <StudyPlanView initialCourseId={initialCourseId} />;
}
