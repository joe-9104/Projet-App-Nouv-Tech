"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "athenia.document.courseMap";

/**
 * Local-only mapping from real backend document UUIDs → preview course IDs,
 * since `Document` on the Django backend does not yet have a `course` FK.
 */
export function useDocumentCourseTags() {
  const [map, setMap] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setMap(JSON.parse(raw) as Record<string, string>);
    } catch {
      // ignore storage errors
    }
  }, []);

  const assignCourse = useCallback((documentId: string, courseId: string) => {
    setMap((prev) => {
      const next = { ...prev };
      if (!courseId || courseId === "unassigned") delete next[documentId];
      else next[documentId] = courseId;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  return { courseMap: map, assignCourse };
}
