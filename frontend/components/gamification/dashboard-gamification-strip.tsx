"use client";

import Link from "next/link";
import { ArrowRight, Award, Flame } from "lucide-react";
import { CompanionArtwork } from "@/components/gamification/companion-artwork";
import { PreviewBadge } from "@/components/preview";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/controls";
import { Surface } from "@/components/ui/surface";
import { Tooltip } from "@/components/ui/tooltip";
import { useGamification } from "@/features/gamification/use-gamification";
import { clamp, cn, pluralize } from "@/lib/utils";
import type { WeeklyStreakDay } from "@/types/gamification";

function MiniDayDot({ day, isZeroHistory }: { day: WeeklyStreakDay; isZeroHistory: boolean }) {
  const isCompleted = day.status === "completed" && day.minutesStudied > 0;
  const isPartial = day.status === "partial" && day.minutesStudied > 0;
  const isMissed = day.status === "missed";
  const isToday = day.status === "today";

  const label = isZeroHistory
    ? `${day.dayShort}: 0 min`
    : `${day.dayShort}: ${day.minutesStudied}/${day.goalMinutes} min (${day.status})`;

  return (
    <Tooltip content={label}>
      <span className="flex flex-col items-center gap-1">
        <span
          className={cn(
            "size-2.5 rounded-full transition-colors",
            isCompleted && "bg-gold",
            isPartial && "bg-champagne",
            isMissed && "border border-dashed border-[#b9bcc3] bg-transparent",
            isToday &&
              (day.minutesStudied > 0
                ? "border border-ink bg-gold"
                : "border border-ink bg-surface"),
            day.status === "upcoming" && "border border-line bg-surface-2/60",
          )}
          aria-hidden
        />
        <span className="font-mono text-[9px] text-fg-3">{day.dayShort[0]}</span>
      </span>
    </Tooltip>
  );
}

export function DashboardGamificationStrip({ className }: { className?: string } = {}) {
  const { snapshot, isZeroHistory } = useGamification();
  const { companion, xp, streak, badges } = snapshot;

  const span = Math.max(1, xp.nextLevelXp - xp.currentLevelXp);
  const earned = Math.max(0, xp.totalXp - xp.currentLevelXp);
  const xpPct = clamp(Math.round((earned / span) * 100), 0, 100);

  const goalPct =
    streak.dailyGoalMinutes > 0
      ? clamp(Math.round((streak.todayMinutes / streak.dailyGoalMinutes) * 100), 0, 100)
      : 0;

  const unlockedBadges = badges.filter((b) => b.unlocked).length;

  return (
    <Surface className={cn("overflow-hidden", className)}>
      <div className="grid divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Mini Minerva + Level & XP */}
        <div className="flex items-center gap-3.5 p-4 sm:px-5 lg:col-span-5">
          <div className="rounded-lg border border-line-subtle bg-canvas p-1">
            <CompanionArtwork
              level={companion.level}
              mood={companion.mood}
              size="sm"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold text-fg">{companion.name}</span>
              <Badge tone="dark" className="font-mono text-[10px] tabular">
                Lv. {companion.level}
              </Badge>
              <span className="truncate text-xs text-fg-2">{companion.title}</span>
            </div>

            <div className="mt-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-fg-3">
                  {isZeroHistory ? "Starter companion" : "Next evolution"}
                </span>
                <span className="font-mono font-medium tabular text-fg-2">
                  {xp.totalXp.toLocaleString()} / {xp.nextLevelXp.toLocaleString()} XP
                </span>
              </div>
              <Progress
                value={xpPct}
                label="Companion XP progress"
                className="mt-1 h-1.5"
              />
            </div>
          </div>
        </div>

        {/* Center: Streak + Mon–Sun Dots + Daily Goal */}
        <div className="flex flex-col justify-center gap-2.5 p-4 sm:px-5 lg:col-span-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <Flame
                className={cn(
                  "size-4",
                  streak.currentStreak > 0 ? "text-gold-ink" : "text-fg-3",
                )}
                aria-hidden
              />
              <span className="font-mono text-sm font-semibold tabular text-fg">
                {pluralize(streak.currentStreak, "day")}
              </span>
              <span className="text-xs text-fg-3">streak</span>
            </div>

            <div className="flex items-center gap-1.5" aria-label="Monday to Sunday study cadence">
              {streak.week.map((day) => (
                <MiniDayDot key={day.dayShort} day={day} isZeroHistory={isZeroHistory} />
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-fg-3">Daily study goal</span>
              <span className="font-mono font-medium tabular text-fg-2">
                {streak.todayMinutes} / {streak.dailyGoalMinutes} min
              </span>
            </div>
            <Progress
              value={goalPct}
              label="Daily study goal"
              className="mt-1 h-1.5"
              barClassName={goalPct >= 100 ? "bg-success" : "bg-champagne"}
            />
          </div>
        </div>

        {/* Right: Badges + Preview tag + Action link */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-canvas/45 p-4 sm:px-5 lg:col-span-3 lg:flex-col lg:items-stretch lg:justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-2">
              <Award className="size-3.5 text-gold-ink" aria-hidden />
              <span className="font-mono font-semibold tabular text-fg">
                {unlockedBadges}/{badges.length}
              </span>{" "}
              badges
            </span>
            <PreviewBadge feature="gamification" />
          </div>

          <Link
            href="/gamification"
            className="group inline-flex items-center justify-between gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs font-medium text-fg shadow-xs transition-colors hover:border-gold-line hover:bg-gold-tint/50"
          >
            <span>Open Companion &amp; Rewards</span>
            <ArrowRight
              className="size-3.5 text-fg-2 transition-transform group-hover:translate-x-0.5 group-hover:text-fg"
              aria-hidden
            />
          </Link>
        </div>
      </div>
    </Surface>
  );
}
