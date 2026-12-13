"use client";

import { useState } from "react";
import { AlertCircle, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { ConfidenceMeter, MasteryBadge } from "@/components/analytics/mastery-badges";
import { Reveal } from "@/components/motion";
import {
  confidenceFromObservations,
  MASTERY_META,
  masteryState,
  MIN_OBSERVATIONS,
} from "@/lib/mastery";
import { cn } from "@/lib/utils";
import type { MasteryState } from "@/types/learning";

const STATE_ORDER: MasteryState[] = ["unknown", "low", "developing", "high"];

const STATE_DETAILS: Record<
  MasteryState,
  {
    threshold: string;
    meaning: string;
    studyAction: string;
    sampleWidth?: number;
  }
> = {
  unknown: {
    threshold: `< ${MIN_OBSERVATIONS} observations`,
    meaning:
      "Insufficient evidence to classify. Never represented as 0% mastery or averaged into your course score.",
    studyAction: "Schedules a 10-min baseline diagnostic",
  },
  low: {
    threshold: "< 55% accuracy (≥ 3 obs)",
    meaning:
      "Demonstrated misconceptions across multiple attempts. Prioritized ahead of unseen material.",
    studyAction: "Triggers high-priority guided review",
    sampleWidth: 42,
  },
  developing: {
    threshold: "55–79% accuracy (≥ 3 obs)",
    meaning:
      "Partial grasp established, with boundary cases or multi-step derivations still slipping.",
    studyAction: "Generates targeted 5-question drills",
    sampleWidth: 68,
  },
  high: {
    threshold: "≥ 80% accuracy (≥ 3 obs)",
    meaning:
      "Consistent accuracy across varied prompts. Maintained via spaced retrieval checks.",
    studyAction: "Moves to low-frequency maintenance",
    sampleWidth: 92,
  },
};

const PRESETS = [
  {
    id: "unseen",
    label: "Unseen concept (1 obs)",
    observations: 1,
    accuracy: 100,
    note: "Even 1/1 correct stays Unknown — 1 observation is statistically insufficient.",
  },
  {
    id: "lucky",
    label: "Early streak (3 obs · 88%)",
    observations: 3,
    accuracy: 88,
    note: "High mastery, Low confidence — promising start, needs more evidence to confirm.",
  },
  {
    id: "gap",
    label: "Confirmed gap (11 obs · 48%)",
    observations: 11,
    accuracy: 48,
    note: "Low mastery, High confidence — a genuine bottleneck prioritized in your study plan.",
  },
  {
    id: "solid",
    label: "Verified mastery (14 obs · 92%)",
    observations: 14,
    accuracy: 92,
    note: "High mastery, High confidence — durable understanding verified across 14 checks.",
  },
] as const;

export function LearnerModelSection() {
  const [observations, setObservations] = useState<number>(11);
  const [accuracy, setAccuracy] = useState<number>(48);

  const computedState = masteryState(
    observations < MIN_OBSERVATIONS ? null : accuracy,
    observations,
  );
  const computedConfidence = confidenceFromObservations(observations);
  const meta = MASTERY_META[computedState];

  return (
    <section
      id="learner-model"
      className="scroll-mt-20 border-b border-line bg-surface py-16 sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8">
        <Reveal>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow mb-2 text-gold-ink">04 · Personalized Learner Model</p>
              <h2 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.028em] text-fg sm:text-[36px]">
                Epistemic honesty: absence of evidence is never 0% mastery.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-fg-2">
              Most platforms conflate “not yet practiced” with “failed,” and treat a single lucky
              guess the same as ten verified answers. Athenia separates{" "}
              <strong className="font-semibold text-fg">Mastery</strong> from{" "}
              <strong className="font-semibold text-fg">Confidence</strong>.
            </p>
          </div>
        </Reveal>

        {/* Learning Intelligence Flow Diagram: Student Activity -> Learner Model -> Recommendations */}
        <div
          data-gsap-stagger
          className="mt-10 grid grid-cols-1 items-center gap-3 rounded-xl border border-line bg-canvas px-4 py-4 sm:px-6 md:grid-cols-[1fr_auto_1fr_auto_1fr]"
        >
          <div data-gsap-item className="rounded-lg border border-line bg-surface px-3.5 py-2.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-fg-3">
              Signal 01
            </p>
            <p className="mt-0.5 text-xs font-semibold text-fg">Student Activity</p>
            <p className="mt-0.5 text-[11px] text-fg-2">Quizzes, checks &amp; PDF study</p>
          </div>

          <svg
            viewBox="0 0 44 16"
            fill="none"
            aria-hidden="true"
            className="hidden h-4 w-11 shrink-0 md:block"
          >
            <path
              data-gsap-svg-draw
              d="M 2 8 L 36 8 M 31 3 L 38 8 L 31 13"
              stroke="#D9A441"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <div
            data-gsap-item
            className="rounded-lg border border-gold-line bg-gold-tint/65 px-3.5 py-2.5"
          >
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-gold-ink">
              Engine 02
            </p>
            <p className="mt-0.5 text-xs font-semibold text-fg">4-State Learner Model</p>
            <p className="mt-0.5 text-[11px] text-fg-2">Mastery × Observation confidence</p>
          </div>

          <svg
            viewBox="0 0 44 16"
            fill="none"
            aria-hidden="true"
            className="hidden h-4 w-11 shrink-0 md:block"
          >
            <path
              data-gsap-svg-draw
              d="M 2 8 L 36 8 M 31 3 L 38 8 L 31 13"
              stroke="#D9A441"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <div data-gsap-item className="rounded-lg border border-line bg-surface px-3.5 py-2.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-fg-3">
              Output 03
            </p>
            <p className="mt-0.5 text-xs font-semibold text-fg">Personalized Recommendations</p>
            <p className="mt-0.5 text-[11px] text-fg-2">Targeted drills &amp; study blocks</p>
          </div>
        </div>

        {/* 4 Epistemic States Architectural Grid */}
        <div className="mt-6">
          <div
            data-gsap-stagger
            className="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-xl border border-line bg-canvas sm:grid-cols-2 sm:divide-x sm:divide-y lg:grid-cols-4 lg:divide-y-0"
          >
            {STATE_ORDER.map((stateKey) => {
              const info = STATE_DETAILS[stateKey];
              const m = MASTERY_META[stateKey];
              const isUnknown = stateKey === "unknown";
              return (
                <div
                  key={stateKey}
                  data-gsap-item
                  className={cn(
                    "flex flex-col justify-between p-5 transition-colors duration-200 hover:bg-canvas/70 sm:p-6",
                    isUnknown ? "bg-gold-tint/35" : "bg-surface",
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <MasteryBadge state={stateKey} />
                      <span className="font-mono text-[10px] text-fg-3">{info.threshold}</span>
                    </div>

                    {/* Visual Encoding Bar */}
                    <div className="mt-4">
                      {isUnknown ? (
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden
                            className="size-2.5 shrink-0 rounded-full border border-dashed border-fg-3 bg-transparent"
                          />
                          <div className="h-2 w-full rounded-full border border-dashed border-mastery-unknown bg-transparent" />
                        </div>
                      ) : (
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                          <div
                            data-gsap-bar={String(info.sampleWidth ?? 0)}
                            className="h-full rounded-full"
                            style={{ width: `${info.sampleWidth}%`, background: m.color }}
                          />
                        </div>
                      )}
                    </div>

                    <p className="mt-3.5 text-[13px] leading-5 text-fg-2">{info.meaning}</p>
                  </div>

                  <div className="mt-5 border-t border-line-subtle pt-3 font-mono text-[11px] text-fg">
                    → {info.studyAction}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Orthogonal Calibrator: Mastery vs. Confidence */}
        <Reveal delay={0.12} className="mt-8">
          <div className="grid grid-cols-1 gap-6 rounded-xl border border-line bg-canvas p-5 sm:p-7 lg:grid-cols-12 lg:items-center">
            {/* Left: Interactive Controls & Presets */}
            <div className="space-y-5 lg:col-span-7">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-gold-ink" aria-hidden />
                <h3 className="text-[15px] font-semibold text-fg">
                  Interactive Learner State Calibrator
                </h3>
              </div>

              <p className="text-[13px] leading-5 text-fg-2">
                Test how Athenia’s classification engine evaluates{" "}
                <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-fg">
                  masteryState(accuracy, observations)
                </code>{" "}
                and{" "}
                <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-fg">
                  confidenceFromObservations(observations)
                </code>{" "}
                independently.
              </p>

              {/* Preset Scenario Pills */}
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((preset) => {
                  const active =
                    preset.observations === observations && preset.accuracy === accuracy;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setObservations(preset.observations);
                        setAccuracy(preset.accuracy);
                      }}
                      className={cn(
                        "min-h-8 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                        active
                          ? "border-ink bg-ink text-white"
                          : "border-line bg-surface text-fg-2 hover:border-[#d2d2ce] hover:text-fg",
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Dual Range Controls */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="obs-slider" className="font-semibold text-fg">
                      Observations (Evidence)
                    </label>
                    <span className="font-mono font-semibold tabular text-fg">
                      {observations} {observations === 1 ? "obs" : "obs"}
                    </span>
                  </div>
                  <input
                    id="obs-slider"
                    type="range"
                    min={0}
                    max={15}
                    value={observations}
                    onChange={(e) => setObservations(Number(e.target.value))}
                    className="mt-2.5 h-2 w-full accent-ink"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-fg-3">
                    <span>0</span>
                    <span>3 (min threshold)</span>
                    <span>10+ (high)</span>
                  </div>
                </div>

                <div className="rounded-lg border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="acc-slider" className="font-semibold text-fg">
                      Demonstrated Accuracy
                    </label>
                    <span className="font-mono font-semibold tabular text-fg">
                      {observations < MIN_OBSERVATIONS ? "—" : `${accuracy}%`}
                    </span>
                  </div>
                  <input
                    id="acc-slider"
                    type="range"
                    min={20}
                    max={100}
                    value={accuracy}
                    onChange={(e) => setAccuracy(Number(e.target.value))}
                    disabled={observations < MIN_OBSERVATIONS}
                    className="mt-2.5 h-2 w-full accent-ink disabled:opacity-40"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-fg-3">
                    <span>20%</span>
                    <span>55% (dev)</span>
                    <span>80% (high)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Live Computed Output Card */}
            <div className="rounded-xl border border-line bg-surface p-5 shadow-sm lg:col-span-5">
              <div className="flex items-center justify-between border-b border-line-subtle pb-3">
                <span className="eyebrow text-[10px]">Computed Epistemic Profile</span>
                <span className="font-mono text-[11px] text-fg-3">2D Learner Vector</span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-line-subtle bg-canvas p-3">
                  <p className="text-[11px] font-medium text-fg-3">Axis 1 · Mastery</p>
                  <div className="mt-2">
                    <MasteryBadge state={computedState} />
                  </div>
                  <p className="mt-1.5 font-mono text-xs font-semibold tabular text-fg">
                    {computedState === "unknown" ? "Uncalibrated (null)" : `${accuracy}% accuracy`}
                  </p>
                </div>

                <div className="rounded-lg border border-line-subtle bg-canvas p-3">
                  <p className="text-[11px] font-medium text-fg-3">Axis 2 · Confidence</p>
                  <div className="mt-2">
                    <ConfidenceMeter level={computedConfidence} />
                  </div>
                  <p className="mt-1.5 font-mono text-xs tabular text-fg-2">
                    {observations} recorded {observations === 1 ? "attempt" : "attempts"}
                  </p>
                </div>
              </div>

              {/* Dynamic Interpretation */}
              <div className="mt-4 rounded-lg border border-gold-line/80 bg-gold-tint/60 p-3.5 text-xs leading-5 text-fg">
                {computedState === "unknown" ? (
                  <p className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-gold-ink" aria-hidden />
                    <span>
                      <strong>Fewer than {MIN_OBSERVATIONS} observations:</strong> Athenia withholds
                      mastery judgement ({meta.rule}) instead of assigning 0%, and recommends a
                      short baseline check.
                    </span>
                  </p>
                ) : (
                  <p className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold-ink" aria-hidden />
                    <span>
                      Classified as <strong>{meta.label}</strong> ({meta.rule}).{" "}
                      {computedConfidence === "low"
                        ? "Because confidence is still low (3–5 obs), Athenia schedules confirmatory practice before retiring the topic."
                        : computedState === "low"
                          ? "High observation count confirms a persistent difficulty — elevated to High Priority in your study plan."
                          : "Backed by sufficient observations to guide adaptive spacing."}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
