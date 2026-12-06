"use client";

import { useMemo } from "react";
import { analyticsApi } from "@/features/analytics/analytics.api";
import { masteryState } from "@/lib/mastery";
import {
  allPreviewConcepts,
  ATLAS_POSITIONS,
  ATLAS_REGIONS,
  ATLAS_VIEWBOX,
  BRIDGE_NOTES,
  courseMasteryHistory,
  courseWeeklyStudy,
  courseWeeklyTargetHours,
  enrichedPreviewActivity,
  previewCourses,
  type AtlasRegion,
  type DailyStudyPoint,
  type EnrichedActivityItem,
} from "@/mocks/learning-extra";
import type { Concept, Course, MasteryPoint, MasteryState } from "@/types/learning";

export interface EnrichedConcept extends Concept {
  state: MasteryState;
  courseCode: string;
  courseTitle: string;
  /** Recent trajectory delta (newest minus oldest sample), null if < 2 samples. */
  delta: number | null;
  /** Symmetric 1-hop neighbor concept IDs across all courses. */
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

export interface LearnerModelSnapshot {
  isPreview: boolean;
  courses: Course[];
  allConcepts: EnrichedConcept[];
  concepts: EnrichedConcept[];
  conceptById: Map<string, EnrichedConcept>;
  distribution: KnowledgeDistribution;
  /** Mean accuracy across calibrated concepts ONLY (state !== "unknown"). Null when none calibrated. */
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
  viewBox: typeof ATLAS_VIEWBOX;
}

export function buildEnrichedConcepts(rawConcepts: Concept[], courses: Course[]): {
  concepts: EnrichedConcept[];
  edges: ConceptEdge[];
} {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const rawIds = new Set(rawConcepts.map((c) => c.id));

  // Build symmetric adjacency map so links work in both directions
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
    const delta =
      c.recent.length >= 2 ? c.recent[c.recent.length - 1] - c.recent[0] : null;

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
      const crossCourse = first.courseId !== second.courseId;
      edges.push({
        id: edgeKey,
        source: a,
        target: b,
        sourceCourseId: first.courseId,
        targetCourseId: second.courseId,
        crossCourse,
        bridgeNote: BRIDGE_NOTES[edgeKey],
      });
    }
  }

  return { concepts, edges };
}

/**
 * Primary hook for Learning Analytics & Knowledge Map.
 * Ready for backend swap once `analyticsApi.available` turns true.
 */
export function useLearnerModel(courseFilter = "all"): LearnerModelSnapshot {
  return useMemo(() => {
    const isPreview = !analyticsApi.available;
    const courses = previewCourses;
    const { concepts: allConcepts, edges } = buildEnrichedConcepts(allPreviewConcepts, courses);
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
      // CRITICAL EPISTEMIC RULE: Unknown (< 3 obs) is NEVER counted as 0%
      if (c.state !== "unknown" && c.accuracy !== null) {
        distribution.calibrated += 1;
        accuracySum += c.accuracy;
      }
    }

    const calibratedAverage =
      distribution.calibrated > 0
        ? Math.round(accuracySum / distribution.calibrated)
        : null;

    const strongConcepts = concepts
      .filter((c) => c.state === "high" && c.accuracy !== null)
      .sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0) || b.observations - a.observations);

    const weakConcepts = concepts
      .filter((c) => (c.state === "low" || c.state === "developing") && c.accuracy !== null)
      .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100) || b.observations - a.observations);

    const history = courseMasteryHistory[courseFilter] ?? courseMasteryHistory.all;
    const weeklyStudy = courseWeeklyStudy[courseFilter] ?? courseWeeklyStudy.all;
    const weeklyTargetHours = courseWeeklyTargetHours[courseFilter] ?? courseWeeklyTargetHours.all;

    const activity =
      courseFilter === "all"
        ? enrichedPreviewActivity
        : enrichedPreviewActivity.filter((a) => a.courseId === courseFilter);

    return {
      isPreview,
      courses,
      allConcepts,
      concepts,
      conceptById,
      distribution,
      calibratedAverage,
      totalObservations,
      strongConcepts,
      weakConcepts,
      history,
      weeklyStudy,
      weeklyTargetHours,
      activity,
      edges,
      regions: ATLAS_REGIONS,
      positions: ATLAS_POSITIONS,
      viewBox: ATLAS_VIEWBOX,
    };
  }, [courseFilter]);
}
