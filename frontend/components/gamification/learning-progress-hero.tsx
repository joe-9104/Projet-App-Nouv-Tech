"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Award, CheckCircle2, Flame, Sparkles, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Surface } from "@/components/ui/surface";
import { clamp, cn, pluralize } from "@/lib/utils";
import type { GamificationSnapshot } from "@/types/gamification";

function AnimatedNumber({ value, suffix = "" }: { value: number; suffix?: string }) {
  const prefersReduced = useReducedMotion();
  const [displayed, setDisplayed] = useState(0);

  useEffect(() => {
    if (prefersReduced) return;
    const startVal = displayed;
    if (startVal === value) return;
    const duration = 520;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayed(Math.round(startVal + (value - startVal) * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, prefersReduced]);

  const shown = prefersReduced ? value : displayed;

  return (
    <span className="font-mono tabular">
      {shown.toLocaleString()}
      {suffix}
    </span>
  );
}

export interface LearningProgressHeroProps {
  snapshot: GamificationSnapshot;
  isLive: boolean;
}

export function LearningProgressHero({ snapshot, isLive }: LearningProgressHeroProps) {
  const prefersReduced = useReducedMotion();
  const { xp, streak, badges, completedActivitiesCount } = snapshot;

  const span = Math.max(1, xp.nextLevelXp - xp.currentLevelXp);
  const earnedInLevel = Math.max(0, xp.totalXp - xp.currentLevelXp);
  const levelPct = clamp(Math.round((earnedInLevel / span) * 100), 0, 100);
  const xpToNext = Math.max(0, xp.nextLevelXp - xp.totalXp);

  const unlockedBadges = badges.filter((b) => b.unlocked).length;
  const totalBadges = badges.length;
  const activitiesCount = completedActivitiesCount ?? xp.transactions.length;
  const hasActiveStreak = streak.currentStreak > 0;

  return (
    <Surface className="overflow-hidden">
      {/* Top dark-accented executive progress header */}
      <div className="border-b border-line bg-ink px-6 py-5 text-white sm:px-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border border-gold/30 bg-white/[0.06] text-gold">
              <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-white/65">
                Lv.
              </span>
              <span className="font-mono text-lg font-bold leading-none tabular">
                {xp.level}
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-gold">
                  Learning Progress Overview
                </p>
                <Badge
                  tone={isLive ? "gold" : "dark"}
                  className={cn(
                    "text-[10px]",
                    !isLive && "border-white/15 bg-white/[0.06] text-white/75",
                  )}
                >
                  {isLive ? "Verified Progress" : "Baseline · 0 Recorded"}
                </Badge>
              </div>

              <h2 className="mt-1 text-lg font-semibold tracking-tight text-white sm:text-xl">
                {xp.levelTitle}
              </h2>
              <p className="mt-0.5 text-xs text-white/65">
                {xpToNext > 0
                  ? `${xpToNext.toLocaleString()} XP needed to reach Level ${xp.level + 1}`
                  : "Maximum evolution tier reached"}
              </p>
            </div>
          </div>

          {/* Animated Level Progression Bar */}
          <div className="w-full lg:max-w-md">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-white/80">
                <AnimatedNumber value={xp.totalXp} suffix=" XP" /> earned
              </span>
              <span className="font-mono text-[11px] tabular text-white/65">
                {earnedInLevel.toLocaleString()} / {span.toLocaleString()} XP ({levelPct}%)
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Level XP progression"
              aria-valuenow={levelPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10"
            >
              <motion.div
                className="h-full rounded-full bg-gold"
                initial={prefersReduced ? { width: `${levelPct}%` } : { width: 0 }}
                animate={{ width: `${levelPct}%` }}
                transition={{ duration: 0.6, ease: [0.25, 1, 0.5, 1] }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] tabular text-white/50">
              <span>Lv. {xp.level}</span>
              <span>Next: Lv. {xp.level + 1} ({xp.nextLevelXp.toLocaleString()} XP)</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Key Motivation Metrics Strip */}
      <div className="grid grid-cols-2 divide-x divide-y divide-line bg-surface sm:grid-cols-4 sm:divide-y-0">
        {/* 1. Total XP */}
        <div className="p-4 sm:px-6 sm:py-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-fg-3">
            <Sparkles className="size-3.5 text-gold-ink" aria-hidden />
            Total XP
          </div>
          <p className="mt-1.5 text-xl font-semibold tracking-tight text-fg">
            <AnimatedNumber value={xp.totalXp} />
          </p>
          <p className="mt-0.5 text-[11px] text-fg-2">
            {xpToNext.toLocaleString()} XP to Lv. {xp.level + 1}
          </p>
        </div>

        {/* 2. Learning Streak */}
        <div className="p-4 sm:px-6 sm:py-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-fg-3">
            <motion.span
              animate={
                hasActiveStreak && !prefersReduced
                  ? { scale: [1, 1.12, 1], opacity: [0.9, 1, 0.9] }
                  : undefined
              }
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              className="inline-flex"
            >
              <Flame
                className={cn(
                  "size-3.5",
                  hasActiveStreak ? "text-warning" : "text-fg-3",
                )}
                aria-hidden
              />
            </motion.span>
            Learning Streak
          </div>
          <p className="mt-1.5 text-xl font-semibold tracking-tight text-fg">
            <AnimatedNumber value={streak.currentStreak} />{" "}
            <span className="text-xs font-medium text-fg-2">
              {streak.currentStreak === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-fg-2">
            Best: {pluralize(streak.longestStreak, "day")}
          </p>
        </div>

        {/* 3. Completed Learning Activities */}
        <div className="p-4 sm:px-6 sm:py-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-fg-3">
            <CheckCircle2 className="size-3.5 text-success" aria-hidden />
            Activities Completed
          </div>
          <p className="mt-1.5 text-xl font-semibold tracking-tight text-fg">
            <AnimatedNumber value={activitiesCount} />
          </p>
          <p className="mt-0.5 text-[11px] text-fg-2">
            Verified quizzes &amp; sessions
          </p>
        </div>

        {/* 4. Achievement Progress */}
        <div className="p-4 sm:px-6 sm:py-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-fg-3">
            <Award className="size-3.5 text-gold-ink" aria-hidden />
            Achievements
          </div>
          <p className="mt-1.5 text-xl font-semibold tracking-tight text-fg">
            <AnimatedNumber value={unlockedBadges} />
            <span className="font-mono text-sm font-normal text-fg-3">
              {" "}
              / {totalBadges}
            </span>
          </p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-fg-2">
            <TrendingUp className="size-3 text-fg-3" aria-hidden />
            {Math.round((unlockedBadges / Math.max(1, totalBadges)) * 100)}% unlocked
          </p>
        </div>
      </div>
    </Surface>
  );
}
