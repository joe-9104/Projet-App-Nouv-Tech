"use client";

import { useCallback, useSyncExternalStore } from "react";

export type LearnerDataMode = "preview" | "zero-history";

const STORAGE_KEY = "athenia.learnerDataMode.v1";
const EVENT = "athenia:data-mode-change";

function readMode(): LearnerDataMode {
  if (typeof window === "undefined") return "preview";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === "zero-history" ? "zero-history" : "preview";
  } catch {
    return "preview";
  }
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

/**
 * Lets students and evaluators switch cleanly between:
 *  - "zero-history": honest new-student state with 0 completed evaluations (no fake scores/streaks)
 *  - "preview": clearly badged sample learner fixtures until System B & C APIs land
 */
export function useLearnerDataMode() {
  const mode = useSyncExternalStore<LearnerDataMode>(subscribe, readMode, () => "preview");

  const setMode = useCallback((next: LearnerDataMode) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent(EVENT));
  }, []);

  return {
    mode,
    isZeroHistory: mode === "zero-history",
    setMode,
  };
}

