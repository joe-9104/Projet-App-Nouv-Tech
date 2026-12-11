"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { analyticsApi } from "@/features/analytics/analytics.api";
import { useDocuments } from "@/features/documents/use-documents";
import { quizzesApi } from "@/features/quizzes/quizzes.api";
import { recommendationsApi, type BackendRecommendation } from "@/features/recommendations/recommendations.api";
import { masteryState, MIN_OBSERVATIONS } from "@/lib/mastery";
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
  /** Resolved ready PDF document ID so "Start Session" opens the student's actual course in Workspace. */
  documentId: string | null;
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

function mapBackendPriority(rec: BackendRecommendation): Priority {
  if (rec.action === "revision") return "high";
  if (rec.action === "collect_more_observations" && rec.mastery !== null) {
    if (rec.mastery < 0.5) return "high";
    return "medium";
  }
  if (rec.action === "practice" || rec.action === "advance") return "medium";
  return "diagnostic";
}

function mapBackendAction(rec: BackendRecommendation): Recommendation["action"] {
  if (rec.action === "revision") return "workspace";
  if (rec.action === "collect_more_observations" && rec.mastery !== null) {
    return rec.mastery < 0.5 ? "workspace" : "quiz";
  }
  if (rec.action === "practice" || rec.action === "advance") return "quiz";
  return "diagnostic";
}

function mapBackendMasteryState(rec: BackendRecommendation, observations: number): MasteryState {
  if (rec.mastery === null || rec.confidence === "none") return "unknown";
  const pct = Math.round(rec.mastery * 100);
  return masteryState(pct, Math.max(observations, MIN_OBSERVATIONS));
}

function buildEnglishTitle(rec: BackendRecommendation, label: string): string {
  if (!rec.concept_code) return "Initial Diagnostic Quiz";
  switch (rec.action) {
    case "revision":
      return `Review & Revise · ${label}`;
    case "practice":
      return `Targeted Practice · ${label}`;
    case "advance":
      return `Advance · ${label}`;
    case "collect_more_observations":
      if (rec.mastery !== null && rec.mastery < 0.5) return `Review Weak Concept · ${label}`;
      if (rec.mastery !== null && rec.mastery < 0.75) return `Practice Concept · ${label}`;
      if (rec.mastery !== null) return `Confirm Mastery · ${label}`;
      return `Collect Observations · ${label}`;
    default:
      return `Diagnostic · ${label}`;
  }
}

function buildEnglishReason(
  rec: BackendRecommendation,
  masteryPct: number | null,
  observations: number,
): string {
  if (!rec.concept_code || masteryPct === null) {
    return "No usable observations recorded yet. Complete a diagnostic quiz to establish your baseline.";
  }
  if (rec.action === "collect_more_observations") {
    return `Current mastery is ${masteryPct}% based on ${observations} observation(s) (low confidence). Complete a few more questions to stabilize this estimate.`;
  }
  if (rec.action === "revision") {
    return `Estimated mastery is ${masteryPct}% (${rec.confidence} confidence). Review the course material and practice this concept.`;
  }
  if (rec.action === "practice") {
    return `Estimated mastery is ${masteryPct}% (${rec.confidence} confidence). Additional practice exercises are recommended.`;
  }
  return `Estimated mastery is ${masteryPct}% (${rec.confidence} confidence). You are ready to advance to the next concept.`;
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

  const profileQuery = useQuery({
    queryKey: ["learning", "profile"],
    queryFn: analyticsApi.profile,
    staleTime: 30_000,
    retry: false,
  });

  const docsQuery = useDocuments();

  const quizHistoryQuery = useQuery({
    queryKey: ["quizzes", "history"],
    queryFn: quizzesApi.history,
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
    const obsByCode = new Map<string, number>();
    for (const c of profileQuery.data?.concepts ?? []) {
      obsByCode.set(c.concept_code, c.observations);
    }
    const courses: Course[] = [];

    const readyDocs = (docsQuery.data?.results ?? []).filter(
      (d) => String(d.status).toLowerCase() === "ready",
    );
    const readyDocIds = new Set(readyDocs.map((d) => d.id));
    const latestQuizDocId =
      (quizHistoryQuery.data ?? []).find(
        (h) => h.document_id && readyDocIds.has(h.document_id),
      )?.document_id ?? null;
    const defaultReadyDocId = latestQuizDocId ?? readyDocs[0]?.id ?? null;

    const systemItems: StudyPlanItem[] = backendRecs.map((rec, idx) => {
      const id = rec.concept_code ? `rec-${rec.concept_code}-${rec.action}` : `rec-global-${idx}`;
      const completedAt = persisted.completedAtById[id] ?? null;
      const snoozedLabel = persisted.snoozedById[id] ?? null;
      const label = rec.concept_code
        ? rec.concept_code.replace(/[_-]+/g, " ").replace(/\b\w/g, (m) => m.toUpperCase())
        : "Diagnostic Assessment";
      const masteryPct = rec.mastery !== null ? Math.round(rec.mastery * 100) : null;
      const obsCount = rec.concept_code ? (obsByCode.get(rec.concept_code) ?? 0) : 0;

      return {
        id,
        priority: mapBackendPriority(rec),
        courseId: "general",
        courseCode: rec.concept_code ? rec.concept_code.toUpperCase() : "START",
        courseTitle: label,
        conceptId: rec.concept_code,
        conceptName: rec.concept_code ? label : null,
        documentId: defaultReadyDocId,
        title: buildEnglishTitle(rec, label),
        reason: buildEnglishReason(rec, masteryPct, obsCount),
        objective:
          rec.action === "revision" || (rec.action === "collect_more_observations" && rec.mastery !== null && rec.mastery < 0.5)
            ? "Review course notes and retake a targeted quiz"
            : rec.mastery !== null
              ? "Practice and verify mastery with additional questions"
              : "Complete a diagnostic assessment",
        minutes: rec.action === "revision" ? 25 : 15,
        action: mapBackendAction(rec),
        currentMastery: masteryPct,
        targetMastery: rec.mastery !== null ? 75 : null,
        observations: obsCount,
        requiredObservations: MIN_OBSERVATIONS,
        masteryState: mapBackendMasteryState(rec, obsCount),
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
        documentId: defaultReadyDocId,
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
  }, [query.data, query.isLoading, query.isError, profileQuery.data, docsQuery.data, quizHistoryQuery.data, persisted, hydrated]);

  return {
    ...computed,
    refetch: () => {
      void query.refetch();
    },
    toggleComplete,
    toggleSnooze,
    addCustomBlock,
    removeCustomBlock,
    toggleObjective,
    resetLocalChanges,
  };
}
