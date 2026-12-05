"use client";

import Link from "next/link";
import { ArrowUpRight, CheckCircle2, HardDrive, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Progress } from "@/components/ui/controls";
import type {
  CompletedWeekEntry,
  WeeklyObjectiveItem,
} from "@/features/recommendations/use-study-plan";
import { cn } from "@/lib/utils";
import type { MasteryGapTarget } from "@/mocks/learning-extra";

export function StudyPlanSidebar({
  objectives,
  gapTargets,
  completedThisWeek,
  onToggleObjective,
}: {
  objectives: WeeklyObjectiveItem[];
  gapTargets: MasteryGapTarget[];
  completedThisWeek: CompletedWeekEntry[];
  onToggleObjective: (id: string) => void;
}) {
  const doneCount = objectives.filter((o) => o.done).length;
  const pct =
    objectives.length > 0 ? Math.round((doneCount / objectives.length) * 100) : 0;

  return (
    <aside
      aria-label="Weekly objectives, mastery goals, and completed sessions"
      className="flex flex-col gap-5"
    >
      {/* 1. Weekly Objectives Interactive Checklist */}
      <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
        <div className="border-b border-line-subtle px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="eyebrow">This Week</p>
              <h2 className="mt-0.5 text-[15px] font-semibold leading-6 text-fg">
                Weekly Objectives
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold text-fg tabular">
              {doneCount}/{objectives.length}
            </span>
          </div>

          <div className="mt-3">
            <Progress
              value={pct}
              label={`Weekly objectives progress: ${doneCount} of ${objectives.length} completed`}
            />
          </div>
        </div>

        <ul className="divide-y divide-line-subtle">
          {objectives.map((obj) => (
            <li key={obj.id}>
              <label
                htmlFor={`objective-${obj.id}`}
                className="flex cursor-pointer items-start gap-3 px-5 py-3.5 transition-colors hover:bg-canvas/70"
              >
                <Checkbox
                  id={`objective-${obj.id}`}
                  checked={obj.done}
                  onCheckedChange={() => onToggleObjective(obj.id)}
                  className="mt-0.5"
                />
                <span
                  className={cn(
                    "text-[13px] leading-5 transition-colors",
                    obj.done ? "text-fg-3 line-through" : "text-fg",
                  )}
                >
                  {obj.label}
                </span>
              </label>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5 border-t border-line-subtle bg-canvas/55 px-5 py-2.5 text-[11px] text-fg-3">
          <HardDrive className="size-3 shrink-0" aria-hidden />
          <span>Checklist state saved locally on this device</span>
        </div>
      </section>

      {/* 2. Gap → Target Mastery Visual */}
      <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-line-subtle px-5 py-4">
          <div>
            <p className="eyebrow">Mastery Goals</p>
            <h2 className="mt-0.5 flex items-center gap-1.5 text-[15px] font-semibold leading-6 text-fg">
              <Target className="size-4 text-gold-ink" aria-hidden />
              Gap → Target
            </h2>
          </div>
          <span className="font-mono text-[11px] text-fg-3">Current / Goal</span>
        </div>

        <ul className="divide-y divide-line-subtle">
          {gapTargets.map((item) => {
            const isLow = item.current < 55;
            const delta = Math.max(0, item.target - item.current);
            const href = item.conceptId
              ? `/knowledge-map?concept=${encodeURIComponent(item.conceptId)}`
              : "/analytics?course=stat310";

            return (
              <li key={item.id} className="px-5 py-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={href}
                      className="group inline-flex items-center gap-1 text-[13px] font-medium text-fg hover:text-gold-ink"
                    >
                      <span className="truncate">{item.label}</span>
                      <ArrowUpRight
                        className="size-3 shrink-0 text-fg-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gold-ink"
                        aria-hidden
                      />
                    </Link>
                    <p className="mt-0.5 text-[11px] text-fg-3">
                      {item.courseCode} · {item.sublabel}
                    </p>
                  </div>

                  <div className="shrink-0 text-right font-mono text-xs tabular">
                    <span
                      className={cn(
                        "font-semibold",
                        isLow ? "text-danger-ink" : "text-warning-ink",
                      )}
                    >
                      {item.current}%
                    </span>
                    <span className="mx-1 text-fg-3">→</span>
                    <span className="font-semibold text-fg">{item.target}%</span>
                  </div>
                </div>

                {/* Dual-layer Mastery Gap Bar with Target Marker */}
                <div
                  className="relative mt-2.5 h-2 w-full rounded-full bg-surface-2"
                  role="img"
                  aria-label={`${item.label}: currently ${item.current}%, target ${item.target}%, gap of ${delta} percentage points`}
                >
                  {/* Shaded target zone */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-gold-tint"
                    style={{ width: `${Math.min(100, item.target)}%` }}
                  />
                  {/* Current calibrated mastery bar */}
                  <div
                    className="relative h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${Math.min(100, item.current)}%`,
                      backgroundColor: isLow
                        ? "var(--color-mastery-low)"
                        : "var(--color-mastery-developing)",
                    }}
                  />
                  {/* Target threshold tick */}
                  <span
                    aria-hidden
                    className="absolute -top-0.5 h-3 w-0.5 rounded-full bg-ink"
                    style={{ left: `${Math.min(99, item.target)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 3. Completed This Week */}
      <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-line-subtle px-5 py-4">
          <div>
            <p className="eyebrow">Momentum</p>
            <h2 className="mt-0.5 text-[15px] font-semibold leading-6 text-fg">
              Completed This Week
            </h2>
          </div>
          <Badge tone="success">{completedThisWeek.length} done</Badge>
        </div>

        {completedThisWeek.length === 0 ? (
          <p className="px-5 py-6 text-center text-xs text-fg-2">
            Mark a study activity complete to track your weekly progress here.
          </p>
        ) : (
          <ul className="divide-y divide-line-subtle">
            {completedThisWeek.map((entry) => (
              <li
                key={entry.id}
                className="flex items-start gap-2.5 px-5 py-3 text-[13px]"
              >
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-success"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-fg">{entry.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-fg-2">
                    <span>{entry.detail}</span>
                    {entry.isLocal && (
                      <Badge tone="gold" className="px-1.5 py-0 text-[10px]">
                        On device
                      </Badge>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
