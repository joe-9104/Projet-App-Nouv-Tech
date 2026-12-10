"use client";

import { motion, useReducedMotion } from "motion/react";
import { Flame, Trophy } from "lucide-react";
import { PreviewBadge } from "@/components/preview";
import { Progress } from "@/components/ui/controls";
import { SectionHeader, Surface } from "@/components/ui/surface";
import { Tooltip } from "@/components/ui/tooltip";
import { clamp, cn, formatDate, pluralize } from "@/lib/utils";
import type { StreakState, WeeklyStreakDay } from "@/types/gamification";

const STATUS_LABEL: Record<WeeklyStreakDay["status"], string> = {
  completed: "Daily goal met",
  partial: "Partial session logged",
  missed: "Missed — no study logged",
  today: "Today — in progress",
  upcoming: "Upcoming",
};

function DayRing({ day, isZeroHistory }: { day: WeeklyStreakDay; isZeroHistory: boolean }) {
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const ratio =
    day.goalMinutes > 0 ? clamp(day.minutesStudied / day.goalMinutes, 0, 1) : 0;
  const dashOffset = circumference * (1 - ratio);

  const isCompleted = day.status === "completed" && day.minutesStudied > 0;
  const isPartial = day.status === "partial" && day.minutesStudied > 0;
  const isToday = day.status === "today";
  const isMissed = day.status === "missed";

  const tooltipText = isZeroHistory
    ? `${day.dayShort} (${formatDate(day.dateIso)}) · ${isToday ? "Today — 0 min studied yet" : "No sessions logged yet"}`
    : `${day.dayShort} (${formatDate(day.dateIso)}) · ${STATUS_LABEL[day.status]} · ${day.minutesStudied} / ${day.goalMinutes} min`;

  return (
    <Tooltip content={tooltipText}>
      <div
        tabIndex={0}
        className="flex flex-col items-center gap-1.5 rounded-lg px-1 py-1.5 outline-none transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-gold"
      >
        <svg viewBox="0 0 36 36" className="size-9" aria-hidden>
          {/* Base track */}
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill={isCompleted ? "#FFF8E6" : "none"}
            stroke={isMissed ? "#D4D4D0" : isToday ? "#25272B" : "#E5E5E2"}
            strokeWidth={isToday ? "1.6" : "1.8"}
            strokeDasharray={isMissed ? "2.5 2.5" : undefined}
          />

          {/* Honest progress arc — strictly only drawn when minutesStudied > 0 */}
          {(isCompleted || isPartial || (isToday && day.minutesStudied > 0)) && (
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke={isCompleted ? "#F5B91B" : isPartial ? "#D9A441" : "#F5B91B"}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={isCompleted ? 0 : dashOffset}
              transform="rotate(-90 18 18)"
            />
          )}

          {/* Center glyph */}
          {isCompleted ? (
            <path
              d="M13.5 18.2 16.5 21.2 22.8 14.8"
              fill="none"
              stroke="#7A5A10"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : isMissed ? (
            <line
              x1="14.5"
              y1="18"
              x2="21.5"
              y2="18"
              stroke="#B9BCC3"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          ) : isPartial || (isToday && day.minutesStudied > 0) ? (
            <text
              x="18"
              y="21"
              textAnchor="middle"
              className="fill-fg font-mono text-[9px] font-semibold"
            >
              {day.minutesStudied}
            </text>
          ) : isToday ? (
            <circle cx="18" cy="18" r="2.2" fill="#25272B" />
          ) : null}
        </svg>

        <span
          className={cn(
            "text-[11px] font-medium",
            isToday ? "font-semibold text-fg" : isMissed ? "text-fg-3" : "text-fg-2",
          )}
        >
          {day.dayShort}
        </span>
      </div>
    </Tooltip>
  );
}

export interface StreakWidgetProps {
  streak: StreakState;
  isZeroHistory: boolean;
}

export function StreakWidget({ streak, isZeroHistory }: StreakWidgetProps) {
  const prefersReduced = useReducedMotion();
  const goalPct =
    streak.dailyGoalMinutes > 0
      ? clamp(Math.round((streak.todayMinutes / streak.dailyGoalMinutes) * 100), 0, 100)
      : 0;
  const minutesLeft = Math.max(0, streak.dailyGoalMinutes - streak.todayMinutes);
  const studiedDaysCount = streak.week.filter((d) => d.minutesStudied > 0).length;
  const missedDaysCount = streak.week.filter((d) => d.status === "missed").length;

  const encouragement = isZeroHistory
    ? "Start at your own pace. Even one focused 20-minute reading session begins building a reliable weekly rhythm."
    : minutesLeft === 0
      ? "Today's study target is complete. Stepping away to consolidate what you reviewed is part of strong retention."
      : missedDaysCount > 0
        ? "One missed day does not erase a week of study—steady recovery matters far more than an unbroken streak."
        : "Consistent daily blocks compound over the semester without needing last-minute cramming.";

  return (
    <Surface className="flex h-full flex-col justify-between overflow-hidden">
      <div className="p-5 sm:p-6">
        <SectionHeader
          eyebrow="Study Cadence"
          title="Weekly Consistency"
          description="Honest Monday–Sunday view of your logged study minutes."
          action={<PreviewBadge feature="gamification" />}
        />

        {/* Current vs Longest Streak */}
        <div className="mt-5 grid grid-cols-2 divide-x divide-line rounded-lg border border-line bg-canvas/50">
          <div className="p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-fg-2">
              <motion.span
                animate={
                  streak.currentStreak > 0 && !prefersReduced
                    ? { scale: [1, 1.15, 1], rotate: [0, -4, 4, 0] }
                    : undefined
                }
                transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                className="inline-flex"
              >
                <Flame
                  className={cn(
                    "size-3.5",
                    streak.currentStreak > 0 ? "text-warning" : "text-fg-3",
                  )}
                  aria-hidden
                />
              </motion.span>
              Current streak
            </div>
            <p className="mt-1.5 font-mono text-[24px] font-semibold leading-7 tracking-tight tabular text-fg">
              {pluralize(streak.currentStreak, "day")}
            </p>
            <p className="mt-1 text-[11px] text-fg-3">
              {isZeroHistory
                ? "No active run yet"
                : `${studiedDaysCount} of 7 days active this week`}
            </p>
          </div>
          <div className="p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-fg-2">
              <Trophy className="size-3.5 text-fg-3" aria-hidden />
              Longest streak
            </div>
            <p className="mt-1.5 font-mono text-[24px] font-semibold leading-7 tracking-tight tabular text-fg">
              {pluralize(streak.longestStreak, "day")}
            </p>
            <p className="mt-1 text-[11px] text-fg-3">
              {isZeroHistory ? "Personal record pending" : "Semester personal best"}
            </p>
          </div>
        </div>

        {/* Monday–Sunday Weekly Rings */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-fg">This week (Mon – Sun)</span>
            <span className="font-mono text-[11px] tabular text-fg-3">
              Goal: {streak.dailyGoalMinutes} min/day
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 rounded-lg border border-line bg-surface p-2">
            {streak.week.map((day) => (
              <DayRing key={day.dayShort} day={day} isZeroHistory={isZeroHistory} />
            ))}
          </div>

          {/* Honest status legend */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-fg-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-gold" aria-hidden />
              Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-champagne" aria-hidden />
              Partial
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full border border-dashed border-[#b9bcc3]" aria-hidden />
              Missed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full border border-ink" aria-hidden />
              Today
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full border border-line" aria-hidden />
              Upcoming
            </span>
          </div>
        </div>

        {/* Daily Study Goal */}
        <div className="mt-5 rounded-lg border border-line bg-canvas/50 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-fg">Today&apos;s study goal</span>
            <span className="font-mono font-semibold tabular text-fg">
              {streak.todayMinutes} / {streak.dailyGoalMinutes} min
            </span>
          </div>
          <Progress
            value={goalPct}
            label="Daily study goal completion"
            className="mt-2 h-2"
            barClassName={goalPct >= 100 ? "bg-success" : "bg-gold"}
          />
          <p className="mt-1.5 text-[11px] text-fg-2">
            {minutesLeft === 0
              ? "Daily goal met."
              : `${minutesLeft} minutes remaining to reach today's target.`}
          </p>
        </div>
      </div>

      {/* Non-manipulative academic encouragement footer */}
      <div className="border-t border-line bg-canvas/60 px-5 py-3.5 sm:px-6">
        <p className="text-xs leading-5 text-fg-2">{encouragement}</p>
      </div>
    </Surface>
  );
}
