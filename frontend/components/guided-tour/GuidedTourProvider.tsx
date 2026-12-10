"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type { DriveStep, Driver } from "driver.js";
import "driver.js/dist/driver.css";
import "./guided-tour.css";
import { GuidedTourProgress } from "@/components/guided-tour/GuidedTourProgress";
import { GuidedTourWelcome } from "@/components/guided-tour/GuidedTourWelcome";
import {
  MAIN_TOUR_STEPS,
  PAGE_TOURS,
  type GuidedTourStepDef,
} from "@/components/guided-tour/tour-config";
import {
  loadActiveCrossRouteTour,
  loadUserTourProgress,
  saveActiveCrossRouteTour,
  saveUserTourProgress,
} from "@/components/guided-tour/tour-storage";
import { useAuth } from "@/features/auth/auth-provider";

interface GuidedTourContextValue {
  isRunning: boolean;
  completedMainTour: boolean;
  interruptedStepIndex: number | null;
  startMainTour: (startIndex?: number) => void;
  resumeMainTour: () => void;
  startPageTour: (tourId: string) => void;
  stopTour: () => void;
}

const GuidedTourContext = createContext<GuidedTourContextValue | null>(null);

function isElementVisible(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function findVisibleTarget(selector: string): HTMLElement | null {
  const nodes = document.querySelectorAll(selector);
  for (const node of nodes) {
    if (isElementVisible(node)) return node;
  }
  return null;
}

/**
 * Waits for a visible DOM target using MutationObserver + RAF (no arbitrary fixed delays).
 * Resolves to null cleanly after maxMs so missing/mobile-hidden elements fall back to a centered step.
 */
function waitForVisibleTarget(selector: string, maxMs = 2200): Promise<HTMLElement | null> {
  return new Promise((resolve) => {
    const immediate = findVisibleTarget(selector);
    if (immediate) {
      resolve(immediate);
      return;
    }

    let settled = false;
    let rafId = 0;
    const deadline = performance.now() + maxMs;

    const finish = (el: HTMLElement | null) => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      resolve(el);
    };

    const check = () => {
      const found = findVisibleTarget(selector);
      if (found) {
        finish(found);
        return;
      }
      if (performance.now() >= deadline) {
        finish(null);
        return;
      }
      rafId = requestAnimationFrame(check);
    };

    const observer = new MutationObserver(() => {
      const found = findVisibleTarget(selector);
      if (found) finish(found);
    });

    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    rafId = requestAnimationFrame(check);
  });
}

export function GuidedTourProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const userId = user?.id ? String(user.id) : null;

  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [completedMainTour, setCompletedMainTour] = useState(false);
  const [interruptedStepIndex, setInterruptedStepIndex] = useState<number | null>(null);

  const driverRef = useRef<Driver | null>(null);
  const navigatingCrossRouteRef = useRef(false);
  const activeRunIdRef = useRef(0);
  const launchMainStepRef = useRef<(stepIndex: number) => Promise<void>>(async () => {});

  const destroyDriver = useCallback(() => {
    if (driverRef.current) {
      try {
        driverRef.current.destroy();
      } catch {
        // Ignore already-destroyed errors
      }
      driverRef.current = null;
    }
    setIsRunning(false);
  }, []);

  // Load persisted per-user state and decide whether to show first-login welcome modal
  useEffect(() => {
    if (status !== "authenticated" || !userId) return;
    const saved = loadUserTourProgress(userId);
    // Defer state sync via microtask to avoid cascading render warning
    queueMicrotask(() => {
      setCompletedMainTour(saved.completedMainTour);
      setInterruptedStepIndex(saved.interruptedStepIndex);

      const pendingCrossRoute = loadActiveCrossRouteTour();
      if (
        !pendingCrossRoute &&
        !saved.completedMainTour &&
        !saved.dismissedWelcome &&
        saved.interruptedStepIndex === null &&
        pathname === "/dashboard"
      ) {
        setWelcomeOpen(true);
      }
    });
  }, [pathname, status, userId]);

  const decoratePopover = useCallback(
    (
      step: GuidedTourStepDef,
      popoverWrapper: HTMLElement,
      onSkip: () => void,
    ) => {
      const titleEl = popoverWrapper.querySelector(".driver-popover-title");
      if (titleEl && !popoverWrapper.querySelector(".athenia-tour-eyebrow")) {
        const eyebrow = document.createElement("div");
        eyebrow.className = "athenia-tour-eyebrow";
        const dot = document.createElement("span");
        dot.className = "athenia-tour-dot";
        dot.setAttribute("aria-hidden", "true");
        eyebrow.appendChild(dot);
        eyebrow.appendChild(
          document.createTextNode(
            step.badge ? `${step.badge} · ${step.section}` : step.section,
          ),
        );
        titleEl.parentElement?.insertBefore(eyebrow, titleEl);
      }

      if (!popoverWrapper.querySelector(".athenia-tour-skip-row")) {
        const skipRow = document.createElement("div");
        skipRow.className = "athenia-tour-skip-row";
        const skipBtn = document.createElement("button");
        skipBtn.type = "button";
        skipBtn.className = "athenia-tour-skip-btn";
        skipBtn.textContent = "Skip tour";
        skipBtn.addEventListener("click", onSkip);
        skipRow.appendChild(skipBtn);
        popoverWrapper.appendChild(skipRow);
      }
    },
    [],
  );

  /**
   * Launches a single step of the 10-step cross-route main tour.
   */
  const launchMainStep = useCallback(
    async (stepIndex: number) => {
      const step = MAIN_TOUR_STEPS[stepIndex];
      if (!step) return;

      const runId = ++activeRunIdRef.current;
      destroyDriver();

      // Navigate if this step lives on a different route
      if (step.route && pathname !== step.route) {
        navigatingCrossRouteRef.current = true;
        saveActiveCrossRouteTour({ tourId: "main", stepIndex, startedAt: Date.now() });
        router.push(step.route);
        return;
      }

      navigatingCrossRouteRef.current = false;
      saveActiveCrossRouteTour({ tourId: "main", stepIndex, startedAt: Date.now() });

      const targetEl = await waitForVisibleTarget(step.selector, 1200);
      if (runId !== activeRunIdRef.current) return;

      if (targetEl) {
        targetEl.scrollIntoView({ block: "nearest", behavior: "auto" });
      }

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const { driver } = await import("driver.js");
      if (runId !== activeRunIdRef.current) return;

      const isFirst = stepIndex === 0;
      const isLast = stepIndex === MAIN_TOUR_STEPS.length - 1;

      const finishTour = (completed: boolean) => {
        saveActiveCrossRouteTour(null);
        navigatingCrossRouteRef.current = false;
        if (completed) {
          const next = saveUserTourProgress(userId, {
            completedMainTour: true,
            dismissedWelcome: true,
            interruptedStepIndex: null,
          });
          setCompletedMainTour(next.completedMainTour);
          setInterruptedStepIndex(null);
        } else {
          const next = saveUserTourProgress(userId, {
            dismissedWelcome: true,
            interruptedStepIndex: stepIndex,
          });
          setInterruptedStepIndex(next.interruptedStepIndex);
        }
        destroyDriver();
      };

      const instance = driver({
        animate: !prefersReduced,
        smoothScroll: !prefersReduced,
        allowClose: true,
        allowKeyboardControl: true,
        overlayOpacity: 0.56,
        stagePadding: 6,
        stageRadius: 10,
        popoverClass: "athenia-tour-popover",
        showProgress: true,
        progressText: `${stepIndex + 1} of ${MAIN_TOUR_STEPS.length}`,
        showButtons: isFirst ? ["next", "close"] : ["previous", "next", "close"],
        nextBtnText: isLast ? "Finish" : "Next →",
        prevBtnText: "Previous",
        steps: [
          {
            element: targetEl ?? undefined,
            popover: {
              title: step.title,
              description: step.description,
              side: targetEl ? (step.side ?? "right") : undefined,
              align: step.align ?? "center",
              onNextClick: () => {
                if (isLast) {
                  finishTour(true);
                  return;
                }
                const nextIdx = stepIndex + 1;
                const nextStep = MAIN_TOUR_STEPS[nextIdx];
                navigatingCrossRouteRef.current = true;
                saveActiveCrossRouteTour({
                  tourId: "main",
                  stepIndex: nextIdx,
                  startedAt: Date.now(),
                });
                destroyDriver();
                if (nextStep?.route && pathname !== nextStep.route) {
                  router.push(nextStep.route);
                } else {
                  void launchMainStepRef.current(nextIdx);
                }
              },
              onPrevClick: () => {
                if (isFirst) return;
                const prevIdx = stepIndex - 1;
                const prevStep = MAIN_TOUR_STEPS[prevIdx];
                navigatingCrossRouteRef.current = true;
                saveActiveCrossRouteTour({
                  tourId: "main",
                  stepIndex: prevIdx,
                  startedAt: Date.now(),
                });
                destroyDriver();
                if (prevStep?.route && pathname !== prevStep.route) {
                  router.push(prevStep.route);
                } else {
                  void launchMainStepRef.current(prevIdx);
                }
              },
            },
          },
        ],
        onPopoverRender: (popover) => {
          decoratePopover(step, popover.wrapper, () => finishTour(false));
        },
        onCloseClick: () => {
          finishTour(false);
        },
        onDestroyed: () => {
          if (!navigatingCrossRouteRef.current) {
            setIsRunning(false);
          }
        },
      });

      driverRef.current = instance;
      setIsRunning(true);
      instance.drive(0);
    },
    [decoratePopover, destroyDriver, pathname, router, userId],
  );

  useEffect(() => {
    launchMainStepRef.current = launchMainStep;
  }, [launchMainStep]);

  // Resume cross-route tour automatically whenever pathname arrives at the pending step's route
  useEffect(() => {
    if (status !== "authenticated") return;
    const pending = loadActiveCrossRouteTour();
    if (!pending || pending.tourId !== "main") return;
    const step = MAIN_TOUR_STEPS[pending.stepIndex];
    if (!step) {
      saveActiveCrossRouteTour(null);
      return;
    }
    if (!step.route || pathname === step.route) {
      queueMicrotask(() => {
        void launchMainStep(pending.stepIndex);
      });
    }
  }, [launchMainStep, pathname, status]);

  // Clean up driver instance on unmount
  useEffect(() => {
    return () => {
      destroyDriver();
    };
  }, [destroyDriver]);

  const startMainTour = useCallback(
    (startIndex = 0) => {
      setWelcomeOpen(false);
      saveUserTourProgress(userId, { dismissedWelcome: true });
      void launchMainStep(startIndex);
    },
    [launchMainStep, userId],
  );

  const resumeMainTour = useCallback(() => {
    const idx = interruptedStepIndex ?? 0;
    void launchMainStep(idx);
  }, [interruptedStepIndex, launchMainStep]);

  const startPageTour = useCallback(
    async (tourId: string) => {
      const def = PAGE_TOURS.find((t) => t.id === tourId);
      if (!def) return;

      const runId = ++activeRunIdRef.current;
      saveActiveCrossRouteTour(null);
      destroyDriver();

      // Only include steps whose target elements currently exist and are visible in the DOM
      const validPairs: { def: GuidedTourStepDef; el: HTMLElement }[] = [];
      for (const s of def.steps) {
        const el = findVisibleTarget(s.selector);
        if (el) validPairs.push({ def: s, el });
      }

      if (validPairs.length === 0) return;

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const { driver } = await import("driver.js");
      if (runId !== activeRunIdRef.current) return;

      const driveSteps: DriveStep[] = validPairs.map(({ def: s, el }) => ({
        element: el,
        popover: {
          title: s.title,
          description: s.description,
          side: s.side ?? "bottom",
          align: s.align ?? "center",
        },
      }));

      const instance = driver({
        animate: !prefersReduced,
        smoothScroll: !prefersReduced,
        allowClose: true,
        allowKeyboardControl: true,
        overlayOpacity: 0.56,
        stagePadding: 6,
        stageRadius: 10,
        popoverClass: "athenia-tour-popover",
        showProgress: true,
        progressText: "{{current}} of {{total}}",
        nextBtnText: "Next →",
        prevBtnText: "Previous",
        doneBtnText: "Done",
        steps: driveSteps,
        onPopoverRender: (popover, { state }) => {
          const idx = state.activeIndex ?? 0;
          const activeStepDef = validPairs[idx]?.def;
          if (activeStepDef) {
            decoratePopover(activeStepDef, popover.wrapper, () => {
              destroyDriver();
            });
          }
        },
        onDestroyed: () => {
          const saved = loadUserTourProgress(userId);
          if (!saved.completedPageTours.includes(tourId)) {
            saveUserTourProgress(userId, {
              completedPageTours: [...saved.completedPageTours, tourId],
            });
          }
          setIsRunning(false);
        },
      });

      driverRef.current = instance;
      setIsRunning(true);
      instance.drive(0);
    },
    [decoratePopover, destroyDriver, userId],
  );

  const stopTour = useCallback(() => {
    saveActiveCrossRouteTour(null);
    destroyDriver();
  }, [destroyDriver]);

  const dismissWelcome = useCallback(() => {
    setWelcomeOpen(false);
    saveUserTourProgress(userId, { dismissedWelcome: true });
  }, [userId]);

  const dismissInterrupted = useCallback(() => {
    setInterruptedStepIndex(null);
    saveActiveCrossRouteTour(null);
    saveUserTourProgress(userId, { interruptedStepIndex: null });
  }, [userId]);

  const value = useMemo<GuidedTourContextValue>(
    () => ({
      isRunning,
      completedMainTour,
      interruptedStepIndex,
      startMainTour,
      resumeMainTour,
      startPageTour,
      stopTour,
    }),
    [
      completedMainTour,
      interruptedStepIndex,
      isRunning,
      resumeMainTour,
      startMainTour,
      startPageTour,
      stopTour,
    ],
  );

  return (
    <GuidedTourContext.Provider value={value}>
      {children}
      <GuidedTourWelcome
        open={welcomeOpen}
        onStart={() => startMainTour(0)}
        onDismiss={dismissWelcome}
      />
      <GuidedTourProgress
        interruptedStepIndex={interruptedStepIndex}
        isRunning={isRunning}
        onResume={resumeMainTour}
        onDismiss={dismissInterrupted}
      />
    </GuidedTourContext.Provider>
  );
}

export function useGuidedTour(): GuidedTourContextValue {
  const ctx = useContext(GuidedTourContext);
  if (!ctx) {
    throw new Error("useGuidedTour must be used inside GuidedTourProvider");
  }
  return ctx;
}
