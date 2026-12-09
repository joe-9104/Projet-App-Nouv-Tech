"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { recommendationsApi, type BackendRecommendation } from "@/features/recommendations/recommendations.api";
import { MIN_OBSERVATIONS } from "@/lib/mastery";
import type { MasteryGapTarget } from "@/mocks/learning-extra";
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

function mapBackendPriority(action: BackendRecommendation["action"]): Priority {
  if (action === "revision") return "high";
  if (action === "practice" || action === "advance") return "medium";
  return "diagnostic";
}

function mapBackendAction(action: BackendRecommendation["action"]): Recommendation["action"] {
  if (action === "revision") return "workspace";
  if (action === "practice" || action === "advance") return "quiz";
  return "diagnostic";
}

function mapBackendMasteryState(rec: BackendRecommendation): MasteryState {
  if (rec.mastery === null || rec.confidence === "none" || rec.confidence === "low") return "unknown";
  const pct = Math.round(rec.mastery * 100);
  if (pct >= 75) return "high";
  if (pct >= 50) return "developing";
  return "low";
}

export function useStudyPlan() {
  const [persisted, setPersisted] = useState<PersistedStudyPlanState>(DEFAULT_PERSISTED);
  const [hydrated, setHydrated] = useState(false);

  const query = useQuery({
    queryKey: ["learning", "recommendations"],
    queryFn: recommendationsApi.list,
    staleTime: 30_000,
    retry: false,
  });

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
          // ignore storage errors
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
    const backendRecs = query.data?.recommendations ?? [];
    const courses: Course[] = [];

    const systemItems: StudyPlanItem[] = backendRecs.map((rec, idx) => {
      const id = rec.concept_code ? `rec-${rec.concept_code}-${rec.action}` : `rec-global-${idx}`;
      const completedAt = persisted.completedAtById[id] ?? null;
      const snoozedLabel = persisted.snoozedById[id] ?? null;
      const label = rec.concept_code
        ? rec.concept_code.replace(/[_-]+/g, " ").replace(/\b\w/g, (m) => m.toUpperCase())
        : "Diagnostic Assessment";
      const masteryPct = rec.mastery !== null ? Math.round(rec.mastery * 100) : null;

      return {
        id,
        priority: mapBackendPriority(rec.action),
        courseId: "general",
        courseCode: rec.concept_code ? rec.concept_code.toUpperCase() : "START",
        courseTitle: label,
        conceptId: rec.concept_code,
        conceptName: rec.concept_code ? label : null,
        title: rec.concept_code ? `${rec.action.replace(/_/g, " ")} · ${label}` : "Initial Diagnostic Quiz",
        reason: rec.reason,
        objective: rec.action === "revision" ? "Review course notes and retake a targeted quiz" : "Collect verified observations",
        minutes: rec.action === "revision" ? 25 : 15,
        action: mapBackendAction(rec.action),
        currentMastery: masteryPct,
        targetMastery: rec.mastery !== null ? 75 : null,
        observations: 0,
        requiredObservations: MIN_OBSERVATIONS,
        masteryState: mapBackendMasteryState(rec),
        completed: Boolean(completedAt),
        completedAt,
        snoozed: Boolean(snoozedLabel),
        snoozedLabel,
        isCustom: false,
      };
    });

    const customItems: StudyPlanItem[] = persisted.customBlocks.map((b) => {
      const completedAt = persisted.completedAtById[b.id] ?? null;
      const snoozedLabel = persisted.snoozedById[b.id] ?? null;
      return {
        id: b.id,
        priority: "custom",
        courseId: b.courseId,
        courseCode: b.courseId.toUpperCase(),
        courseTitle: b.courseId,
        conceptId: null,
        conceptName: null,
        title: b.title,
        reason: `Scheduled by you for ${b.daySlot} · Saved on this device.`,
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

    const objectives: WeeklyObjectiveItem[] = [];
    const completedThisWeek: CompletedWeekEntry[] = items
      .filter((i) => i.completed)
      .map((i) => ({
        id: `done-${i.id}`,
        title: i.title,
        detail: `${i.courseCode} · ${i.minutes} min`,
        isLocal: true,
      }));

    const gapTargets: MasteryGapTarget[] = [];

    const hasLocalChanges =
      Object.keys(persisted.completedAtById).length > 0 ||
      Object.keys(persisted.snoozedById).length > 0 ||
      persisted.customBlocks.length > 0;

    return {
      isPreview: false,
      isLoading: query.isLoading,
      isError: query.isError,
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
  }, [query.data, query.isLoading, query.isError, persisted, hydrated]);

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
