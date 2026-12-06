import { BookOpen, FileUp, ListChecks, Sparkles } from "lucide-react";
import type { DailyStudyPoint, EnrichedActivityItem } from "@/mocks/learning-extra";
import { cn, formatDate } from "@/lib/utils";
import type { ActivityItem } from "@/types/learning";

const KIND_ICON: Record<ActivityItem["kind"], typeof ListChecks> = {
  quiz: ListChecks,
  ai: Sparkles,
  reading: BookOpen,
  upload: FileUp,
};

const KIND_TONE: Record<ActivityItem["kind"], string> = {
  quiz: "bg-gold-tint text-gold-ink border-gold-line",
  ai: "bg-surface-2 text-fg border-line",
  reading: "bg-info-bg text-info-ink border-[#d5deef]",
  upload: "bg-success-bg text-success border-[#cfe6de]",
};

export function StudyActivitySection({
  weeklyStudy,
  weeklyTargetHours,
  activity,
}: {
  weeklyStudy: DailyStudyPoint[];
  weeklyTargetHours: number;
  activity: EnrichedActivityItem[];
}) {
  const totalMinutes = weeklyStudy.reduce((sum, d) => sum + d.minutes, 0);
  const totalHours = totalMinutes / 60;
  const maxMinutes = Math.max(60, ...weeklyStudy.map((d) => d.minutes));
  const peakMinutes = Math.max(...weeklyStudy.map((d) => d.minutes));
  const goalPct = Math.min(100, Math.round((totalHours / Math.max(1, weeklyTargetHours)) * 100));

  return (
    <section
      aria-label="Study cadence and recent learning activity"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      {/* Daily Study Hours Rhythm */}
      <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-xs lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow mb-1">Weekly Cadence</p>
            <h2 className="text-[15px] font-semibold leading-6 text-fg">
              Daily Study Rhythm
            </h2>
            <p className="mt-0.5 text-[13px] text-fg-2">
              Active reading, AI workspace sessions, and diagnostic drills this week.
            </p>
          </div>

          <div className="text-right">
            <p className="font-mono text-lg font-semibold text-fg tabular">
              {totalHours.toFixed(1)}h{" "}
              <span className="text-xs font-normal text-fg-2">
                / {weeklyTargetHours}h target
              </span>
            </p>
            <p className="font-mono text-[11px] text-fg-3 tabular">
              {goalPct}% of weekly goal
            </p>
          </div>
        </div>

        <div
          className="mt-6 grid h-44 grid-cols-7 items-end gap-2.5 sm:gap-4"
          role="list"
          aria-label="Daily study duration Monday through Sunday"
        >
          {weeklyStudy.map((d) => {
            const heightPct = d.minutes === 0 ? 4 : Math.max(10, Math.round((d.minutes / maxMinutes) * 100));
            const isPeak = d.minutes > 0 && d.minutes === peakMinutes;
            const hrsLabel =
              d.minutes >= 60
                ? `${(d.minutes / 60).toFixed(1)}h`
                : `${d.minutes}m`;

            return (
              <div
                key={d.day}
                role="listitem"
                className="flex h-full flex-col items-center justify-end gap-2"
              >
                <span className="font-mono text-[11px] text-fg-2 tabular">
                  {hrsLabel}
                </span>

                <div className="relative flex h-full w-full items-end rounded-md bg-canvas p-1">
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={cn(
                      "w-full rounded-xs transition-all duration-300",
                      d.minutes === 0
                        ? "bg-line"
                        : isPeak
                          ? "bg-gold shadow-[0_0_0_1px_rgb(217_164_65/0.35)]"
                          : "bg-ink/85",
                    )}
                  />
                </div>

                <span
                  className={cn(
                    "text-xs font-medium",
                    isPeak ? "font-semibold text-fg" : "text-fg-2",
                  )}
                >
                  {d.day}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3 text-xs text-fg-2">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-ink/85" aria-hidden />
              Focused session time
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-gold" aria-hidden />
              Peak study day
            </span>
          </div>
          <span className="font-mono text-[11px] text-fg-3 tabular">
            Avg {Math.round(totalMinutes / 7)} min / day
          </span>
        </div>
      </div>

      {/* Recent Learning Activity Timeline */}
      <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-xs lg:col-span-5">
        <div>
          <p className="eyebrow mb-1">Observation Log</p>
          <h2 className="text-[15px] font-semibold leading-6 text-fg">
            Recent Learning Activity
          </h2>
          <p className="mt-0.5 text-[13px] text-fg-2">
            Latest events contributing evidence to your learner model.
          </p>

          {activity.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-fg-2">
              No recent activity recorded for this course.
            </p>
          ) : (
            <ol className="mt-4 divide-y divide-line-subtle">
              {activity.map((item) => {
                const Icon = KIND_ICON[item.kind];
                return (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={cn(
                          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border",
                          KIND_TONE[item.kind],
                        )}
                        aria-hidden
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-[13px] font-medium text-fg">
                            {item.title}
                          </p>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-fg-2">
                          {item.detail}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="block font-mono text-[11px] text-fg-3">
                        {item.courseCode}
                      </span>
                      <span className="block text-[11px] text-fg-3">
                        {formatDate(item.when)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
