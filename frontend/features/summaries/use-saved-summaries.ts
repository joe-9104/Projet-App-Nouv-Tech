"use client";

import { useCallback, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { summariesApi } from "./summaries.api";
import { NotIntegratedError } from "@/lib/api/errors";
import type { CourseSummaryDto } from "@/types/summaries";

const STORAGE_KEY = "athenia.savedSummaries.drafts.v1";
const EVENT = "athenia:summaries-change";

let cachedRaw: string | null = null;
let cachedList: CourseSummaryDto[] = [];

function readDrafts(): CourseSummaryDto[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    cachedList = raw ? (JSON.parse(raw) as CourseSummaryDto[]) : [];
    return cachedList;
  } catch {
    return [];
  }
}

function writeDrafts(next: CourseSummaryDto[]) {
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedList = next;
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}

function subscribe(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const onChange = () => cb();
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useSavedSummaries() {
  const summaries = useSyncExternalStore<CourseSummaryDto[]>(subscribe, readDrafts, () => []);

  const saveSummaryDraft = useCallback(
    async (input: {
      documentId: string;
      documentTitle: string;
      courseId?: string;
      courseCode?: string;
      title: string;
      content: string;
      sourcePages: number[];
    }) => {
      // Attempt typed backend boundary first so future integration is seamless.
      try {
        await summariesApi.create({
          document_id: input.documentId,
          title: input.title,
          content: input.content,
          source_pages: input.sourcePages,
        });
      } catch (err) {
        if (!(err instanceof NotIntegratedError)) {
          toast.error("Could not save summary to server.");
          return null;
        }
      }

      const draft: CourseSummaryDto = {
        id: `draft-${Date.now()}`,
        documentId: input.documentId,
        documentTitle: input.documentTitle,
        courseId: input.courseId || "general",
        courseCode: input.courseCode || "DOC",
        title: input.title,
        content: input.content,
        sourcePages: input.sourcePages,
        createdAt: new Date().toISOString(),
        persistence: "local_draft",
      };
      const next = [draft, ...readDrafts()];
      writeDrafts(next);
      toast.info("Saved as local browser draft", {
        description: "Persistent summary storage awaits POST /api/summaries/.",
      });
      return draft;
    },
    [],
  );

  const removeSummaryDraft = useCallback((id: string) => {
    const next = readDrafts().filter((s) => s.id !== id);
    writeDrafts(next);
    toast.success("Removed local draft");
  }, []);

  return {
    summaries,
    saveSummaryDraft,
    removeSummaryDraft,
    serverPersistenceAvailable: summariesApi.available,
  };
}

