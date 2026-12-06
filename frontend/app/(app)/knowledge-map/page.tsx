import type { Metadata } from "next";
import { KnowledgeMapView } from "@/components/knowledge-map/knowledge-map-view";

export const metadata: Metadata = {
  title: "Knowledge Map — Athenia",
  description:
    "Interactive academic concept atlas mapping calibrated mastery, observation confidence, and cross-course conceptual bridges.",
};

export default async function KnowledgeMapPage({
  searchParams,
}: {
  searchParams: Promise<{
    course?: string | string[];
    concept?: string | string[];
  }>;
}) {
  const resolved = await searchParams;
  const initialCourseId =
    typeof resolved.course === "string" ? resolved.course : undefined;
  const initialConceptId =
    typeof resolved.concept === "string" ? resolved.concept : undefined;

  return (
    <KnowledgeMapView
      initialCourseId={initialCourseId}
      initialConceptId={initialConceptId}
    />
  );
}
