"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { buildEnrichedConcepts, type EnrichedConcept } from "@/features/analytics/use-learner-model";
import { recommendationsApi } from "@/features/recommendations/recommendations.api";
import { MIN_OBSERVATIONS } from "@/lib/mastery";
import {
  allPreviewConcepts,
  allPreviewRecommendations,
  previewCompletedThisWeek,
  previewCourses,
  previewMasteryGapTargets,
  previewWeeklyObjectives,
  RECOMMENDATION_TARGET_MASTERY,
  type MasteryGapTarget,
} from "@/mocks/learning-extra";
import type { Course, MasteryState, Priority, Recommendation } from "@/types/learning";

const STORAGE_KEY = "athenia:study-plan:v1";

export interface CustomStudyBlock {
  id: string;
  title: string;
  courseId: string;
  daySlot: string;
  minutes: number;
  objective: string;
  action: "workspace" | "quiz";
  createdAt: string;
}

interface PersistedStudyPlanState {
  completedAtById: Record<string, string>;
  snoozedById: Record<string, string>;
  customBlocks: CustomStudyBlock[];
  objectiveDoneById: Record<string, boolean>;
}

const DEFAULT_PERSISTED: PersistedStudyPlanState = {
  completedAtById: {},
  snoozedById: {},
  customBlocks: [],
  objectiveDoneById: {},
};

function readPersistedState(): PersistedStudyPlanState {
  if (typeof window === "undefined") return DEFAULT_PERSISTED;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return DEFAULT_PERSISTED;
    const obj = parsed as Record<string, unknown>;

    const completedAtById: Record<string, string> = {};
    if (obj.completedAtById && typeof obj.completedAtById === "object") {
      for (const [k, v] of Object.entries(obj.completedAtById as Record<string, unknown>)) {
        if (typeof v === "string") completedAtById[k] = v;
      }
    }

    const snoozedById: Record<string, string> = {};
    if (obj.snoozedById && typeof obj.snoozedById === "object") {
      for (const [k, v] of Object.entries(obj.snoozedById as Record<string, unknown>)) {
        if (typeof v === "string") snoozedById[k] = v;
      }
    }

    const objectiveDoneById: Record<string, boolean> = {};
    if (obj.objectiveDoneById && typeof obj.objectiveDoneById === "object") {
      for (const [k, v] of Object.entries(obj.objectiveDoneById as Record<string, unknown>)) {
        if (typeof v === "boolean") objectiveDoneById[k] = v;
      }
    }

    const customBlocks: CustomStudyBlock[] = [];
    if (Array.isArray(obj.customBlocks)) {
      for (const item of obj.customBlocks) {
        if (!item || typeof item !== "object") continue;
        const b = item as Record<string, unknown>;
        if (
          typeof b.id === "string" &&
          typeof b.title === "string" &&
          typeof b.courseId === "string" &&
          typeof b.daySlot === "string" &&
          typeof b.minutes === "number" &&
          typeof b.objective === "string" &&
          (b.action === "workspace" || b.action === "quiz") &&
          typeof b.createdAt === "string"
        ) {
          customBlocks.push({
            id: b.id,
            title: b.title,
            courseId: b.courseId,
            daySlot: b.daySlot,
            minutes: b.minutes,
            objective: b.objective,
            action: b.action,
            createdAt: b.createdAt,
          });
        }
      }
    }

    return { completedAtById, snoozedById, customBlocks, objectiveDoneById };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

export interface StudyPlanItem {
  id: string;
  priority: Priority | "custom";
  courseId: string;
  courseCode: string;
  courseTitle: string;
  conceptId: string | null;
  conceptName: string | null;
  title: string;
  reason: string;
  objective: string;
  minutes: number;
  action: Recommendation["action"];
  daySlot?: string;
  currentMastery: number | null;
  targetMastery: number | null;
  observations: number;
  requiredObservations: number;
  masteryState: MasteryState;
  completed: boolean;
  completedAt: string | null;
  snoozed: boolean;
  snoozedLabel: string | null;
  isCustom: boolean;
}

export interface WeeklyObjectiveItem {
  id: string;
  label: string;
  done: boolean;
}

export interface CompletedWeekEntry {
  id: string;
  title: string;
  detail: string;
  isLocal?: boolean;
}

export interface AddCustomBlockInput {
  title: string;
  courseId: string;
  daySlot: string;
  minutes: number;
  objective?: string;
  action: "workspace" | "quiz";
}

const PRIORITY_WEIGHT: Record<StudyPlanItem["priority"], number> = {
  high: 0,
  medium: 1,
  diagnostic: 2,
  custom: 3,
};

export function useStudyPlan() {
  const [persisted, setPersisted] = useState<PersistedStudyPlanState>(DEFAULT_PERSISTED);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setPersisted(readPersistedState());
    setHydrated(true);
  }, []);

  const updatePersisted = useCallback(
    (updater: (prev: PersistedStudyPlanState) => PersistedStudyPlanState) => {
      setPersisted((prev) => {
        const next = updater(prev);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors in restricted browsing modes
        }
        return next;
      });
    },
    [],
  );

  const toggleComplete = useCallback(
    (id: string) => {
      updatePersisted((prev) => {
        const nextCompleted = { ...prev.completedAtById };
        const nextSnoozed = { ...prev.snoozedById };
        if (nextCompleted[id]) {
          delete nextCompleted[id];
        } else {
          nextCompleted[id] = new Date().toISOString();
          delete nextSnoozed[id];
        }
        return { ...prev, completedAtById: nextCompleted, snoozedById: nextSnoozed };
      });
    },
    [updatePersisted],
  );

  const toggleSnooze = useCallback(
    (id: string) => {
      updatePersisted((prev) => {
        const nextSnoozed = { ...prev.snoozedById };
        if (nextSnoozed[id]) {
          delete nextSnoozed[id];
        } else {
          nextSnoozed[id] = "Tomorrow · Morning";
        }
        return { ...prev, snoozedById: nextSnoozed };
      });
    },
    [updatePersisted],
  );

  const addCustomBlock = useCallback(
    (input: AddCustomBlockInput) => {
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) return;
      const newBlock: CustomStudyBlock = {
        id: `custom-${Date.now()}`,
        title: trimmedTitle,
        courseId: input.courseId,
        daySlot: input.daySlot,
        minutes: Math.max(5, Math.min(180, Math.round(input.minutes) || 25)),
        objective:
          input.objective?.trim() ||
          (input.action === "quiz"
            ? "Complete a self-directed practice check"
            : "Review lecture passages and synthesize key takeaways"),
        action: input.action,
        createdAt: new Date().toISOString(),
      };
      updatePersisted((prev) => ({
        ...prev,
        customBlocks: [newBlock, ...prev.customBlocks],
      }));
    },
    [updatePersisted],
  );

  const removeCustomBlock = useCallback(
    (id: string) => {
      updatePersisted((prev) => {
        const nextCompleted = { ...prev.completedAtById };
        const nextSnoozed = { ...prev.snoozedById };
        delete nextCompleted[id];
        delete nextSnoozed[id];
        return {
          ...prev,
          completedAtById: nextCompleted,
          snoozedById: nextSnoozed,
          customBlocks: prev.customBlocks.filter((b) => b.id !== id),
        };
      });
    },
    [updatePersisted],
  );

  const toggleObjective = useCallback(
    (id: string) => {
      updatePersisted((prev) => ({
        ...prev,
        objectiveDoneById: {
          ...prev.objectiveDoneById,
          [id]: !prev.objectiveDoneById[id],
        },
      }));
    },
    [updatePersisted],
  );

  const resetLocalChanges = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setPersisted(DEFAULT_PERSISTED);
  }, []);

  const computed = useMemo(() => {
    const isPreview = !recommendationsApi.available;
    const courses: Course[] = previewCourses;
    const courseMap = new Map(courses.map((c) => [c.id, c]));
    const { concepts } = buildEnrichedConcepts(allPreviewConcepts, courses);
    const conceptMap = new Map<string, EnrichedConcept>(concepts.map((c) => [c.id, c]));

    const systemItems: StudyPlanItem[] = allPreviewRecommendations.map((rec) => {
      const course = courseMap.get(rec.courseId);
      const concept = conceptMap.get(rec.conceptId);
      const state: MasteryState = concept?.state ?? "unknown";
      const completedAt = persisted.completedAtById[rec.id] ?? null;
      const snoozedLabel = persisted.snoozedById[rec.id] ?? null;

      return {
        id: rec.id,
        priority: rec.priority,
        courseId: rec.courseId,
        courseCode: course?.code ?? rec.courseId.toUpperCase(),
        courseTitle: course?.title ?? rec.courseId,
        conceptId: rec.conceptId,
        conceptName: concept?.name ?? null,
        title: rec.title,
        reason: rec.reason,
        objective: rec.objective,
        minutes: rec.minutes,
        action: rec.action,
        currentMastery: state === "unknown" ? null : (concept?.accuracy ?? null),
        targetMastery: RECOMMENDATION_TARGET_MASTERY[rec.id] ?? 75,
        observations: concept?.observations ?? 0,
        requiredObservations: MIN_OBSERVATIONS,
        masteryState: state,
        completed: Boolean(completedAt),
        completedAt,
        snoozed: Boolean(snoozedLabel),
        snoozedLabel,
        isCustom: false,
      };
    });

    const customItems: StudyPlanItem[] = persisted.customBlocks.map((b) => {
      const course = courseMap.get(b.courseId);
      const completedAt = persisted.completedAtById[b.id] ?? null;
      const snoozedLabel = persisted.snoozedById[b.id] ?? null;

      return {
        id: b.id,
        priority: "custom",
        courseId: b.courseId,
        courseCode: course?.code ?? b.courseId.toUpperCase(),
        courseTitle: course?.title ?? b.courseId,
        conceptId: null,
        conceptName: null,
        title: b.title,
        reason: `Scheduled by you for ${b.daySlot} · Saved locally on this device.`,
        objective: b.objective,
        minutes: b.minutes,
        action: b.action,
        daySlot: b.daySlot,
        currentMastery: null,
        targetMastery: null,
        observations: 0,
        requiredObservations: MIN_OBSERVATIONS,
        masteryState: "unknown",
        completed: Boolean(completedAt),
        completedAt,
        snoozed: Boolean(snoozedLabel),
        snoozedLabel,
        isCustom: true,
      };
    });

    const items = [...systemItems, ...customItems].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.snoozed !== b.snoozed) return a.snoozed ? 1 : -1;
      return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    });

    const upcomingItems = items.filter((i) => !i.completed);
    const activeMinutes = upcomingItems
      .filter((i) => !i.snoozed)
      .reduce((sum, i) => sum + i.minutes, 0);
    const priorityGapCount = upcomingItems.filter(
      (i) => i.priority === "high" || i.masteryState === "low",
    ).length;
    const diagnosticCount = upcomingItems.filter((i) => i.priority === "diagnostic").length;

    const objectives: WeeklyObjectiveItem[] = previewWeeklyObjectives.map((o) => ({
      ...o,
      done: persisted.objectiveDoneById[o.id] ?? o.done,
    }));

    const localCompletedEntries: CompletedWeekEntry[] = items
      .filter((i) => i.completed)
      .map((i) => ({
        id: `done-${i.id}`,
        title: i.title,
        detail: `${i.courseCode} · ${i.minutes} min · Saved on device`,
        isLocal: true,
      }));

    const completedThisWeek: CompletedWeekEntry[] = [
      ...localCompletedEntries,
      ...previewCompletedThisWeek,
    ];

    const gapTargets: MasteryGapTarget[] = previewMasteryGapTargets;

    const hasLocalChanges =
      Object.keys(persisted.completedAtById).length > 0 ||
      Object.keys(persisted.snoozedById).length > 0 ||
      persisted.customBlocks.length > 0 ||
      Object.values(persisted.objectiveDoneById).some(Boolean);

    return {
      isPreview,
      hydrated,
      hasLocalChanges,
      courses,
      items,
      upcomingCount: upcomingItems.length,
      completedCount: items.length - upcomingItems.length,
      activeMinutes,
      priorityGapCount,
      diagnosticCount,
      objectives,
      gapTargets,
      completedThisWeek,
    };
  }, [persisted, hydrated]);

  return {
    ...computed,
    toggleComplete,
    toggleSnooze,
    addCustomBlock,
    removeCustomBlock,
    toggleObjective,
    resetLocalChanges,
  };
}
