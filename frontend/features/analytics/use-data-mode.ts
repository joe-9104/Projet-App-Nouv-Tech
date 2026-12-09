"use client";

import { useCallback, useSyncExternalStore } from "react";

export type LearnerDataMode = "zero-history" | "preview";

const STORAGE_KEY = "athenia.learnerDataMode.v1";
const EVENT = "athenia:data-mode-change";

function readMode(): LearnerDataMode {
  return "zero-history";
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
 * Production data mode: authenticated views always display real backend data
 * (or honest empty states when the user has no recorded activity yet).
 */
export function useLearnerDataMode() {
  const mode = useSyncExternalStore<LearnerDataMode>(subscribe, readMode, () => "zero-history");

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
    isZeroHistory: true,
    setMode,
  };
}
