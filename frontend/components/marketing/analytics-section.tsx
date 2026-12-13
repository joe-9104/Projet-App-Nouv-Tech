"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Activity, Layers, TrendingUp } from "lucide-react";
import { Reveal } from "@/components/motion";
import { PreviewBadge } from "@/components/preview";
import { previewMasteryHistory } from "@/mocks/learning";
import { cn } from "@/lib/utils";
import type { MasteryPoint } from "@/types/learning";

const MasteryTrajectoryChart = dynamic(() => import("./mastery-trajectory-chart"), {
  ssr: false,
  loading: () => <div className="skeleton h-[272px] w-full sm:h-[300px]" aria-hidden />,
});

type ScopeKey = "all" | "math101" | "prob102";

const TRAJECTORY_SCOPES: Record<
  ScopeKey,
  {
    label: string;
    subtitle: string;
    points: MasteryPoint[];
    delta: string;
    calibratedCount: string;
    unknownCount: string;
  }
> = {
  all: {
    label: "All Courses",
    subtitle: "3 active courses · 14 calibrated concepts",
    points: previewMasteryHistory,
    delta: "+15 pts",
    calibratedCount: "14 / 17 concepts",
    unknownCount: "3 held in Unknown",
  },
  math101: {
    label: "MATH 101",
    subtitle: "Algebra & Calculus Basics · 6 calibrated concepts",
    points: [
      { week: "W1", mastery: 58, observations: 8 },
      { week: "W2", mastery: 63, observations: 19 },
      { week: "W3", mastery: 69, observations: 31 },
      { week: "W4", mastery: 74, observations: 44 },
      { week: "W5", mastery: 77, observations: 56 },
      { week: "W6", mastery: 81, observations: 66 },
    ],
    delta: "+23 pts",
    calibratedCount: "6 / 7 concepts",
    unknownCount: "1 held in Unknown",
  },
  prob102: {
    label: "PROB 102",
    subtitle: "Introductory Probability · 3 calibrated concepts",
    points: [
      { week: "W1", mastery: 64, observations: 5 },
      { week: "W2", mastery: 62, observations: 11 },
      { week: "W3", mastery: 59, observations: 17 },
      { week: "W4", mastery: 57, observations: 23 },
      { week: "W5", mastery: 60, observations: 29 },
      { week: "W6", mastery: 62, observations: 34 },
    ],
    delta: "Needs review",
    calibratedCount: "3 / 4 concepts",
    unknownCount: "1 held in Unknown",
  },
};

export function AnalyticsSection() {
  const [scope, setScope] = useState<ScopeKey>("all");
  const active = TRAJECTORY_SCOPES[scope];
  const latest = active.points[active.points.length - 1];

  return (
    <section
      id="analytics"
      className="scroll-mt-20 border-b border-line bg-canvas py-16 sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8">
        <Reveal>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow mb-2 text-gold-ink">05 · Learning Analytics</p>
              <h2 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.028em] text-fg sm:text-[36px]">
                “How is my demonstrated accuracy evolving as evidence accumulates?”
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-fg-2">
              Analytics should answer a diagnostic question, not decorate a page. Athenia plots
              calibrated accuracy alongside observation volume so plateaus and regressions stand out
              immediately.
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.08} className="mt-10">
          <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-md">
            {/* Top Analytical Bar */}
            <div className="flex flex-col gap-3 border-b border-line bg-canvas/70 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-fg">
                    Mastery Trajectory vs. Cumulative Evidence
                  </h3>
                  <PreviewBadge feature="analytics" />
                </div>
                <p className="mt-0.5 text-xs text-fg-2">{active.subtitle}</p>
              </div>

              {/* Course Filter Pills */}
              <div
                role="tablist"
                aria-label="Filter trajectory by course"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(Object.keys(TRAJECTORY_SCOPES) as ScopeKey[]).map((key) => {
                  const isSelected = key === scope;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setScope(key)}
                      className={cn(
                        "min-h-8 rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors",
                        isSelected
                          ? "border-ink bg-ink text-white"
                          : "border-line bg-surface text-fg-2 hover:text-fg",
                      )}
                    >
                      {TRAJECTORY_SCOPES[key].label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chart + Telemetry Side Column */}
            <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              <div className="p-4 sm:p-6 lg:col-span-8">
                {/* Chart Legend */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-fg-2">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden className="h-0.5 w-3.5 bg-ink" />
                      <span aria-hidden className="size-2 rounded-full border border-ink bg-gold" />
                      <span>Demonstrated accuracy (%)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden className="size-2.5 rounded-xs bg-ink/15" />
                      <span>Cumulative observations</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[10px]">
                    <span className="text-success">── 80% High</span>
                    <span className="text-warning-ink">── 55% Developing</span>
                  </div>
                </div>

                <MasteryTrajectoryChart data={active.points} />
              </div>

              {/* Right Analytical Readout */}
              <div
                data-gsap-stagger
                className="flex flex-col justify-between divide-y divide-line-subtle bg-canvas/35 lg:col-span-4"
              >
                <div data-gsap-item className="p-5">
                  <div className="flex items-center justify-between text-xs text-fg-2">
                    <span className="flex items-center gap-1.5 font-medium">
                      <TrendingUp className="size-3.5 text-gold-ink" aria-hidden />
                      Week 6 Calibrated Accuracy
                    </span>
                    <span className="rounded bg-gold-tint px-1.5 py-0.5 font-mono text-[11px] font-semibold text-gold-ink">
                      {active.delta}
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular text-fg">
                    {latest.mastery}%
                  </p>
                  <p className="mt-1 text-xs leading-5 text-fg-2">
                    Computed strictly across concepts meeting the ≥ 3 observation threshold.
                  </p>
                </div>

                <div data-gsap-item className="p-5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-fg-2">
                    <Activity className="size-3.5 text-fg-3" aria-hidden />
                    <span>Evidence Depth</span>
                  </div>
                  <p className="mt-1.5 font-mono text-xl font-semibold tabular text-fg">
                    {latest.observations} observations
                  </p>
                  <p className="mt-1 text-xs leading-5 text-fg-2">
                    Quizzes and verified concept checks recorded over 6 study weeks.
                  </p>
                </div>

                <div data-gsap-item className="p-5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-fg-2">
                    <Layers className="size-3.5 text-fg-3" aria-hidden />
                    <span>Epistemic Coverage</span>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-fg">
                      {active.calibratedCount}
                    </span>
                    <span className="font-mono text-[11px] text-fg-3">{active.unknownCount}</span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-fg-2">
                    Uncalibrated concepts remain isolated from accuracy trends until measured.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
