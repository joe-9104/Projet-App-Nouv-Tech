"use client";

import { Info } from "lucide-react";
import type { KnowledgeDistribution } from "@/features/analytics/use-learner-model";
import { PreviewBadge } from "@/components/preview";
import { Tooltip } from "@/components/ui/tooltip";
import { MASTERY_THRESHOLDS, MIN_OBSERVATIONS } from "@/lib/mastery";
import { cn, pluralize } from "@/lib/utils";
import type { MasteryState } from "@/types/learning";

interface TierDescriptor {
  state: MasteryState;
  title: string;
  rule: string;
  dotClass: string;
  accentText: string;
  barBg?: string;
  hatched?: boolean;
}

const TIERS: TierDescriptor[] = [
  {
    state: "high",
    title: "High Mastery",
    rule: `≥ ${MASTERY_THRESHOLDS.high}% accuracy · ≥ ${MIN_OBSERVATIONS} obs`,
    dotClass: "bg-mastery-high",
    accentText: "text-success",
    barBg: "var(--color-mastery-high)",
  },
  {
    state: "developing",
    title: "Developing Mastery",
    rule: `${MASTERY_THRESHOLDS.developing}–${MASTERY_THRESHOLDS.high - 1}% accuracy · ≥ ${MIN_OBSERVATIONS} obs`,
    dotClass: "bg-mastery-developing",
    accentText: "text-warning-ink",
    barBg: "var(--color-mastery-developing)",
  },
  {
    state: "low",
    title: "Low Mastery",
    rule: `< ${MASTERY_THRESHOLDS.developing}% accuracy · ≥ ${MIN_OBSERVATIONS} obs`,
    dotClass: "bg-mastery-low",
    accentText: "text-danger-ink",
    barBg: "var(--color-mastery-low)",
  },
  {
    state: "unknown",
    title: "Unknown Knowledge",
    rule: `< ${MIN_OBSERVATIONS} observations · Insufficient data`,
    dotClass: "border border-dashed border-fg-2 bg-surface",
    accentText: "text-fg-2",
    hatched: true,
  },
];

export function KnowledgeDistributionStrip({
  distribution,
  calibratedAverage,
  totalObservations,
  activeStateFilter,
  onSelectState,
}: {
  distribution: KnowledgeDistribution;
  calibratedAverage: number | null;
  totalObservations: number;
  activeStateFilter: MasteryState | "all";
  onSelectState: (state: MasteryState | "all") => void;
}) {
  const total = Math.max(1, distribution.total);
  const calibratedPct = (state: "high" | "developing" | "low") =>
    (distribution[state] / total) * 100;
  const unknownPct = (distribution.unknown / total) * 100;

  return (
    <section
      aria-label="Four-state knowledge distribution"
      className="rounded-xl border border-line bg-surface shadow-xs overflow-hidden"
    >
      {/* Top summary bar */}
      <div className="flex flex-col gap-3 border-b border-line-subtle px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <div className="flex items-baseline gap-2">
            <span className="eyebrow">Calibrated Mastery</span>
            <span className="font-mono text-[22px] font-semibold leading-7 tracking-tight text-fg tabular">
              {calibratedAverage !== null ? `${calibratedAverage}%` : "—"}
            </span>
          </div>
          <span className="text-[13px] text-fg-2">
            across{" "}
            <strong className="font-medium text-fg tabular">
              {distribution.calibrated} of {distribution.total}
            </strong>{" "}
            concepts ·{" "}
            <span className="font-mono text-xs text-fg-2 tabular">
              {totalObservations} total obs
            </span>
          </span>
          {distribution.unknown > 0 && (
            <Tooltip content="Concepts with fewer than 3 observations remain uncalibrated. Athenia never treats unknown concepts as 0% mastery.">
              <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-fg-2">
                <Info className="size-3 text-fg-3" aria-hidden />
                {pluralize(distribution.unknown, "unknown concept")} excluded from average
              </span>
            </Tooltip>
          )}
        </div>

        <div className="flex items-center gap-2">
          {activeStateFilter !== "all" && (
            <button
              type="button"
              onClick={() => onSelectState("all")}
              className="text-xs font-medium text-gold-ink underline decoration-gold-line underline-offset-4 hover:text-fg"
            >
              Clear tier filter
            </button>
          )}
          <PreviewBadge feature="analytics" />
        </div>
      </div>

      {/* Proportional 4-state stacked bar with explicit separation for Unknown */}
      <div className="px-5 pt-4 pb-3">
        <div
          className="flex h-3 w-full items-stretch gap-1"
          role="img"
          aria-label={`Distribution: ${distribution.high} high, ${distribution.developing} developing, ${distribution.low} low, and ${distribution.unknown} unknown concepts`}
        >
          {/* Calibrated segments */}
          {distribution.calibrated > 0 && (
            <div
              className="flex h-full overflow-hidden rounded-sm bg-surface-2"
              style={{ width: `${((distribution.calibrated / total) * 100).toFixed(2)}%` }}
            >
              {TIERS.filter((t) => !t.hatched).map((tier) => {
                const count = distribution[tier.state];
                if (count === 0) return null;
                const widthInCalibrated = (count / distribution.calibrated) * 100;
                const dimmed =
                  activeStateFilter !== "all" && activeStateFilter !== tier.state;
                return (
                  <button
                    key={tier.state}
                    type="button"
                    onClick={() =>
                      onSelectState(activeStateFilter === tier.state ? "all" : tier.state)
                    }
                    title={`${tier.title}: ${pluralize(count, "concept")} (${Math.round(calibratedPct(tier.state as "high" | "developing" | "low"))}%)`}
                    aria-label={`Filter by ${tier.title} (${count})`}
                    style={{
                      width: `${widthInCalibrated.toFixed(2)}%`,
                      backgroundColor: tier.barBg,
                    }}
                    className={cn(
                      "h-full transition-opacity duration-150 first:rounded-l-sm last:rounded-r-sm hover:brightness-105",
                      dimmed && "opacity-30",
                    )}
                  />
                );
              })}
            </div>
          )}

          {/* Uncalibrated / Unknown segment — hatched & dashed, visually decoupled */}
          {distribution.unknown > 0 && (
            <button
              type="button"
              onClick={() =>
                onSelectState(activeStateFilter === "unknown" ? "all" : "unknown")
              }
              title={`Unknown Knowledge: ${pluralize(distribution.unknown, "concept")} (< ${MIN_OBSERVATIONS} observations — not 0%)`}
              aria-label={`Filter by Unknown Knowledge (${distribution.unknown})`}
              style={{
                width: `${unknownPct.toFixed(2)}%`,
                backgroundImage:
                  "repeating-linear-gradient(-45deg, #e3e4e8 0px, #e3e4e8 4px, #ffffff 4px, #ffffff 8px)",
              }}
              className={cn(
                "h-full rounded-sm border border-dashed border-fg-3 transition-opacity duration-150",
                activeStateFilter !== "all" &&
                  activeStateFilter !== "unknown" &&
                  "opacity-35",
              )}
            />
          )}
        </div>
      </div>

      {/* 4 Ruled Metric Blocks */}
      <div className="grid grid-cols-1 divide-y divide-line-subtle border-t border-line-subtle sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {TIERS.map((tier, idx) => {
          const count = distribution[tier.state];
          const share = Math.round((count / total) * 100);
          const selected = activeStateFilter === tier.state;
          return (
            <button
              key={tier.state}
              type="button"
              onClick={() => onSelectState(selected ? "all" : tier.state)}
              aria-pressed={selected}
              className={cn(
                "group flex flex-col items-start gap-1.5 px-5 py-4 text-left transition-colors duration-150 hover:bg-canvas/70",
                idx >= 2 && "sm:border-t sm:border-line-subtle lg:border-t-0",
                idx % 2 === 1 && "sm:border-l sm:border-line-subtle lg:border-l-0",
                selected && "bg-gold-tint/55 hover:bg-gold-tint/75",
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className={cn("inline-flex items-center gap-2 text-xs font-semibold", tier.accentText)}>
                  <span className={cn("size-2 rounded-full", tier.dotClass)} aria-hidden />
                  {tier.title}
                </span>
                <span className="font-mono text-[11px] text-fg-3 tabular">{share}%</span>
              </div>

              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-semibold tracking-tight text-fg tabular">
                  {count}
                </span>
                <span className="text-xs text-fg-2">
                  {count === 1 ? "concept" : "concepts"}
                </span>
              </div>

              <p className="text-xs leading-4 text-fg-2">{tier.rule}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
