"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { analyticsApi, type BackendConceptEstimate } from "@/features/analytics/analytics.api";
import { masteryState } from "@/lib/mastery";
import type { AtlasRegion, DailyStudyPoint, EnrichedActivityItem } from "@/mocks/learning-extra";
import type { Concept, ConfidenceLevel, Course, MasteryPoint, MasteryState } from "@/types/learning";

export interface EnrichedConcept extends Concept {
  state: MasteryState;
  courseCode: string;
  courseTitle: string;
  delta: number | null;
  neighbors: string[];
}

export interface ConceptEdge {
  id: string;
  source: string;
  target: string;
  sourceCourseId: string;
  targetCourseId: string;
  crossCourse: boolean;
  bridgeNote?: string;
}

export interface KnowledgeDistribution {
  high: number;
  developing: number;
  low: number;
  unknown: number;
  total: number;
  calibrated: number;
}

const DEFAULT_VIEWBOX = { width: 1000, height: 640 } as const;

export interface LearnerModelSnapshot {
  isPreview: boolean;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  courses: Course[];
  allConcepts: EnrichedConcept[];
  concepts: EnrichedConcept[];
  conceptById: Map<string, EnrichedConcept>;
  distribution: KnowledgeDistribution;
  calibratedAverage: number | null;
  totalObservations: number;
  strongConcepts: EnrichedConcept[];
  weakConcepts: EnrichedConcept[];
  history: MasteryPoint[];
  weeklyStudy: DailyStudyPoint[];
  weeklyTargetHours: number;
  activity: EnrichedActivityItem[];
  edges: ConceptEdge[];
  regions: AtlasRegion[];
  positions: Record<string, { x: number; y: number }>;
  viewBox: typeof DEFAULT_VIEWBOX;
}

function mapConfidence(c: BackendConceptEstimate["confidence"]): ConfidenceLevel {
  if (c === "none") return "insufficient";
  if (c === "medium") return "moderate";
  return c;
}

function formatConceptLabel(code: string): string {
  return code
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

export function buildEnrichedConcepts(rawConcepts: Concept[], courses: Course[]): {
  concepts: EnrichedConcept[];
  edges: ConceptEdge[];
} {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const rawIds = new Set(rawConcepts.map((c) => c.id));

  const adjacency = new Map<string, Set<string>>();
  for (const c of rawConcepts) {
    if (!adjacency.has(c.id)) adjacency.set(c.id, new Set());
    for (const rel of c.related) {
      if (!rawIds.has(rel) || rel === c.id) continue;
      adjacency.get(c.id)?.add(rel);
      if (!adjacency.has(rel)) adjacency.set(rel, new Set());
      adjacency.get(rel)?.add(c.id);
    }
  }

  const concepts: EnrichedConcept[] = rawConcepts.map((c) => {
    const course = courseMap.get(c.courseId);
    const state = masteryState(c.accuracy, c.observations);
    const safeAccuracy = state === "unknown" ? null : c.accuracy;
    const delta = c.recent.length >= 2 ? c.recent[c.recent.length - 1] - c.recent[0] : null;

    return {
      ...c,
      accuracy: safeAccuracy,
      state,
      courseCode: course?.code ?? c.courseId.toUpperCase(),
      courseTitle: course?.title ?? c.courseId,
      delta,
      neighbors: Array.from(adjacency.get(c.id) ?? []),
    };
  });

  const conceptMap = new Map(concepts.map((c) => [c.id, c]));
  const seenEdges = new Set<string>();
  const edges: ConceptEdge[] = [];

  for (const c of concepts) {
    for (const nId of c.neighbors) {
      const neighbor = conceptMap.get(nId);
      if (!neighbor) continue;
      const [a, b] = c.id < nId ? [c.id, nId] : [nId, c.id];
      const edgeKey = `${a}--${b}`;
      if (seenEdges.has(edgeKey)) continue;
      seenEdges.add(edgeKey);
      const first = conceptMap.get(a)!;
      const second = conceptMap.get(b)!;
      edges.push({
        id: edgeKey,
        source: a,
        target: b,
        sourceCourseId: first.courseId,
        targetCourseId: second.courseId,
        crossCourse: first.courseId !== second.courseId,
      });
    }
  }

  return { concepts, edges };
}

/**
 * Primary hook for Learning Analytics & Knowledge Map.
 * Fetches real concept mastery estimates from Django GET /api/learning/profile/.
 * Never injects hardcoded or mock learner metrics.
 */
export function useLearnerModel(courseFilter = "all"): LearnerModelSnapshot {
  const query = useQuery({
    queryKey: ["learning", "profile"],
    queryFn: analyticsApi.profile,
    staleTime: 30_000,
    retry: false,
  });

  return useMemo(() => {
    const backendConcepts = query.data?.concepts ?? [];

    const rawConcepts: Concept[] = backendConcepts.map((item) => ({
      id: item.concept_code,
      name: formatConceptLabel(item.concept_code),
      courseId: "general",
      accuracy: item.mastery !== null ? Math.round(item.mastery * 100) : null,
      observations: item.observations,
      confidence: mapConfidence(item.confidence),
      related: [],
      recent: [],
      lastPracticed: null,
    }));

    const courses: Course[] =
      rawConcepts.length > 0
        ? [
            {
              id: "general",
              code: "ALL",
              title: "Tracked Concepts",
              semester: "",
              documentCount: 0,
              conceptCount: rawConcepts.length,
              masteredConcepts: rawConcepts.filter((c) => masteryState(c.accuracy, c.observations) === "high").length,
              mastery: null,
              lastActivity: "",
            },
          ]
        : [];

    const { concepts: allConcepts, edges } = buildEnrichedConcepts(rawConcepts, courses);
    const conceptById = new Map(allConcepts.map((c) => [c.id, c]));

    const concepts =
      courseFilter === "all"
        ? allConcepts
        : allConcepts.filter((c) => c.courseId === courseFilter);

    const distribution: KnowledgeDistribution = {
      high: 0,
      developing: 0,
      low: 0,
      unknown: 0,
      total: concepts.length,
      calibrated: 0,
    };

    let accuracySum = 0;
    let totalObservations = 0;

    for (const c of concepts) {
      distribution[c.state] += 1;
      totalObservations += c.observations;
      if (c.state !== "unknown" && c.accuracy !== null) {
        distribution.calibrated += 1;
        accuracySum += c.accuracy;
      }
    }

    const calibratedAverage =
      distribution.calibrated > 0 ? Math.round(accuracySum / distribution.calibrated) : null;

    const strongConcepts = concepts
      .filter((c) => c.state === "high" && c.accuracy !== null)
      .sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0) || b.observations - a.observations);

    const weakConcepts = concepts
      .filter((c) => (c.state === "low" || c.state === "developing") && c.accuracy !== null)
      .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100) || b.observations - a.observations);

    // Deterministic radial positions for real concepts in the knowledge atlas
    const positions: Record<string, { x: number; y: number }> = {};
    allConcepts.forEach((c, idx) => {
      const angle = (idx / Math.max(1, allConcepts.length)) * Math.PI * 2;
      const radius = 160 + (idx % 3) * 55;
      positions[c.id] = {
        x: Math.round(500 + Math.cos(angle) * radius),
        y: Math.round(320 + Math.sin(angle) * radius * 0.72),
      };
    });

    return {
      isPreview: false,
      isLoading: query.isLoading,
      isError: query.isError,
      refetch: () => {
        void query.refetch();
      },
      courses,
      allConcepts,
      concepts,
      conceptById,
      distribution,
      calibratedAverage,
      totalObservations,
      strongConcepts,
      weakConcepts,
      history: [],
      weeklyStudy: [],
      weeklyTargetHours: 8,
      activity: [],
      edges,
      regions: [],
      positions,
      viewBox: DEFAULT_VIEWBOX,
    };
  }, [query.data, query.isLoading, query.isError, courseFilter]);
}
