import type { Metadata } from "next";
import { AnalyticsView } from "@/components/analytics/analytics-view";

export const metadata: Metadata = {
  title: "Learning Analytics — Athenia",
  description:
    "Inspect calibrated concept mastery, observation confidence, and longitudinal learning trajectories.",
};

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  const resolved = await searchParams;
  const initialCourseId =
    typeof resolved.course === "string" ? resolved.course : undefined;

  return <AnalyticsView initialCourseId={initialCourseId} />;
}
