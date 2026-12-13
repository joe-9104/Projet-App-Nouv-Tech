"use client";

import { BookOpen, Clock, Flame, Layers } from "lucide-react";
import type { FocusInsightsData } from "@/lib/focus/focus-types";

export function FocusInsights({ insights }: { insights: FocusInsightsData }) {
  const maxDayMins = Math.max(
    1,
    ...insights.dailyBreakdown.map((d) => d.minutes),
  );
  const hasAnyData = insights.completedSessionsCount > 0;

  return (
    <div className="space-y-4" data-testid="focus-insights">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-line bg-canvas/70 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-fg-3">
            <Clock className="size-3.5 text-gold-ink" />
            <span>This week</span>
          </div>
          <p className="mt-1 font-mono text-lg font-semibold tabular text-fg">
            {insights.totalMinutesThisWeek} min
          </p>
        </div>

        <div className="rounded-xl border border-line bg-canvas/70 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-fg-3">
            <Layers className="size-3.5 text-gold-ink" />
            <span>Completed</span>
          </div>
          <p className="mt-1 font-mono text-lg font-semibold tabular text-fg">
            {insights.completedSessionsCount}{" "}
            <span className="font-sans text-xs font-normal text-fg-3">
              {insights.completedSessionsCount === 1 ? "session" : "sessions"}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-line bg-canvas/70 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-fg-3">
            <BookOpen className="size-3.5 text-fg-3" />
            <span>Top subject</span>
          </div>
          <p className="mt-1 truncate text-xs font-semibold text-fg">
            {insights.mostStudiedSubject ?? "—"}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-canvas/70 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-fg-3">
            <Flame className="size-3.5 text-fg-3" />
            <span>Avg duration</span>
          </div>
          <p className="mt-1 font-mono text-sm font-semibold tabular text-fg">
            {insights.averageDurationMinutes > 0
              ? `${insights.averageDurationMinutes} min`
              : "—"}
          </p>
        </div>
      </div>

      {/* Compact Weekly Bar Chart — rendered ONLY when real sessions exist */}
      {hasAnyData ? (
        <div className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-fg">Weekly focus minutes</span>
            <span className="font-mono text-fg-3">
              {insights.activeDaysThisWeek}/7 active days
            </span>
          </div>
          <div className="mt-3 grid grid-cols-7 items-end gap-2">
            {insights.dailyBreakdown.map((day) => {
              const heightPct =
                day.minutes > 0 ? Math.max(14, Math.round((day.minutes / maxDayMins) * 100)) : 4;
              return (
                <div key={day.dateIso} className="flex flex-col items-center gap-1.5">
                  <div className="flex h-16 w-full items-end justify-center">
                    <div
                      title={`${day.dayShort}: ${day.minutes} min`}
                      className={
                        day.minutes > 0
                          ? "w-full max-w-[22px] rounded-t-md bg-gold transition-all"
                          : "w-full max-w-[22px] rounded-t-md bg-line/70"
                      }
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-fg-3">{day.dayShort}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line bg-canvas/50 px-4 py-5 text-center">
          <p className="text-xs font-medium text-fg">No weekly focus data yet</p>
          <p className="mt-1 text-[11px] text-fg-3">
            Complete your first focus session to see personal weekly minutes and subject trends.
          </p>
        </div>
      )}
    </div>
  );
}
