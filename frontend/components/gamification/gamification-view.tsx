"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  CloudOff,
  Lock,
  RefreshCw,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import { BadgesGallery } from "@/components/gamification/badges-gallery";
import { CompanionArtwork } from "@/components/gamification/companion-artwork";
import { CompanionCard } from "@/components/gamification/companion-card";
import { LearningProgressHero } from "@/components/gamification/learning-progress-hero";
import { StreakWidget } from "@/components/gamification/streak-widget";
import { XpLevelCard } from "@/components/gamification/xp-level-card";
import { Enter } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { PageHeader, Surface } from "@/components/ui/surface";
import { useGamification } from "@/features/gamification/use-gamification";

function GamificationSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading learning progress">
      {/* Hero skeleton */}
      <Surface className="overflow-hidden">
        <div className="bg-ink/90 p-6 sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="size-12 animate-pulse rounded-xl bg-white/10" />
              <div className="space-y-2">
                <div className="h-3 w-36 animate-pulse rounded bg-white/10" />
                <div className="h-5 w-44 animate-pulse rounded bg-white/15" />
                <div className="h-3 w-52 animate-pulse rounded bg-white/10" />
              </div>
            </div>
            <div className="w-full space-y-2 lg:max-w-md">
              <div className="flex justify-between">
                <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
                <div className="h-3 w-28 animate-pulse rounded bg-white/10" />
              </div>
              <div className="h-2.5 w-full animate-pulse rounded-full bg-white/10" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-y divide-line bg-surface sm:grid-cols-4 sm:divide-y-0">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2 p-4 sm:px-6">
              <div className="h-3 w-20 animate-pulse rounded bg-surface-2" />
              <div className="h-6 w-16 animate-pulse rounded bg-surface-2" />
              <div className="h-2.5 w-24 animate-pulse rounded bg-surface-2" />
            </div>
          ))}
        </div>
      </Surface>

      {/* Companion card skeleton */}
      <Surface className="grid divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="flex flex-col items-center gap-4 bg-canvas/60 p-6 lg:col-span-5">
          <div className="size-44 animate-pulse rounded-full bg-surface-2" />
          <div className="h-4 w-36 animate-pulse rounded bg-surface-2" />
          <div className="h-14 w-full animate-pulse rounded-lg bg-surface-2" />
        </div>
        <div className="space-y-5 p-6 lg:col-span-7">
          <div className="h-20 w-full animate-pulse rounded-lg bg-surface-2" />
          <div className="grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-lg bg-surface-2" />
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-11 animate-pulse rounded-lg bg-surface-2" />
            ))}
          </div>
        </div>
      </Surface>
    </div>
  );
}

export function GamificationView() {
  const prefersReduced = useReducedMotion();
  const {
    snapshot,
    loadState,
    isZeroHistory,
    hasRealProgress,
    performAction,
    lastReaction,
    xpCelebration,
    dismissXpCelebration,
    refresh,
  } = useGamification();

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow="Companion & Rewards"
          title="Minerva & Study Milestones"
          description="Track your academic cadence, verified XP progression, unlocked distinctions, and scholar companion evolution."
          actions={
            loadState !== "loading" && (
              <Button variant="secondary" size="sm" onClick={() => void refresh()}>
                <RefreshCw className="size-3.5" aria-hidden />
                Refresh
              </Button>
            )
          }
        />
      </Enter>

      {/* State 1: Loading Skeleton */}
      {loadState === "loading" && <GamificationSkeleton />}

      {/* State 2: Authentication Required */}
      {loadState === "unauthenticated" && (
        <Surface className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl border border-line bg-canvas text-fg-2">
            <Lock className="size-5" aria-hidden />
          </span>
          <h2 className="mt-4 text-base font-semibold text-fg">
            Sign in to view your learning progress
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-fg-2">
            Your XP, streaks, achievements, and companion evolution are private to your account.
          </p>
          <div className="mt-5">
            <Button asChild variant="gold" size="sm">
              <Link href="/login?next=/gamification">
                Sign in to Athenia
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </Button>
          </div>
        </Surface>
      )}

      {/* State 3: Network Error */}
      {loadState === "network_error" && (
        <Surface className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl border border-line bg-canvas text-fg-2">
            <WifiOff className="size-5" aria-hidden />
          </span>
          <h2 className="mt-4 text-base font-semibold text-fg">
            Unable to load your progress right now
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-fg-2">
            We couldn&apos;t reach the Athenia server. Check your connection and try again — your learning records remain safe.
          </p>
          <div className="mt-5">
            <Button variant="secondary" size="sm" onClick={() => void refresh()}>
              <RefreshCw className="size-3.5" aria-hidden />
              Try again
            </Button>
          </div>
        </Surface>
      )}

      {/* State 4, 5, 6: Live / Zero Activity / Backend Persistence Pending */}
      {(loadState === "live" ||
        loadState === "zero_activity" ||
        loadState === "backend_unavailable") && (
        <>
          {/* Live XP Gain / Level-Up Celebration Banner (only for real backend deltas) */}
          <AnimatePresence>
            {xpCelebration && (
              <motion.div
                role="status"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.25, 1, 0.5, 1] }}
                className="flex items-center justify-between gap-4 rounded-xl border border-gold-line bg-gold-tint px-5 py-3.5 shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-gold">
                    <Sparkles className="size-4" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-fg">
                      {xpCelebration.leveledUp
                        ? `Level Up! Reached Level ${xpCelebration.newLevel} — ${xpCelebration.newTitle}`
                        : `+${xpCelebration.amount} XP earned`}
                    </p>
                    <p className="text-xs text-fg-2">{xpCelebration.reason}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={dismissXpCelebration}
                  aria-label="Dismiss reward notification"
                  className="rounded-md p-1 text-fg-3 transition-colors hover:bg-black/5 hover:text-fg"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Intentional Empty / Onboarding State when zero activity or backend sync pending */}
          {isZeroHistory && (
            <Surface
              role="status"
              className="flex flex-col gap-5 border-gold-line/60 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
            >
              <div className="flex items-center gap-4">
                <div className="hidden rounded-xl border border-line bg-canvas p-1.5 sm:block">
                  <CompanionArtwork level={1} mood="curious" size="sm" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-fg">
                      Your learning journey starts here.
                    </p>
                    {loadState === "backend_unavailable" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-fg-3">
                        <CloudOff className="size-3" aria-hidden />
                        Progress sync pending
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[13px] leading-5 text-fg-2">
                    Complete your first learning activity to start earning XP, building a study streak, and evolving Minerva.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button asChild variant="secondary" size="sm">
                  <Link href="/documents">
                    <BookOpen className="size-3.5" aria-hidden />
                    Open Library
                  </Link>
                </Button>
                <Button asChild variant="gold" size="sm">
                  <Link href="/quizzes">
                    Start a Quiz
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </Button>
              </div>
            </Surface>
          )}

          {/* 1. Learning Progress Overview Hero */}
          <Enter delay={0.03}>
            <div data-tour="gamif-hero">
              <LearningProgressHero snapshot={snapshot} isLive={hasRealProgress} />
            </div>
          </Enter>

          {/* 2. Virtual Companion Showcase & 5-Stage Evolution Roadmap */}
          <Enter delay={0.07}>
            <div data-tour="gamif-companion">
              <CompanionCard
                companion={snapshot.companion}
                xp={snapshot.xp}
                onAction={performAction}
                lastReaction={lastReaction}
                isZeroHistory={isZeroHistory}
              />
            </div>
          </Enter>

          {/* 3. Asymmetric Cadence & XP Ledger Split */}
          <Enter delay={0.11}>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5" data-tour="gamif-streak">
                <StreakWidget streak={snapshot.streak} isZeroHistory={isZeroHistory} />
              </div>
              <div className="lg:col-span-7">
                <XpLevelCard xp={snapshot.xp} isZeroHistory={isZeroHistory} />
              </div>
            </div>
          </Enter>

          {/* 4. Filterable Badges & Distinctions Gallery */}
          <Enter delay={0.15}>
            <div data-tour="gamif-badges">
              <BadgesGallery badges={snapshot.badges} isZeroHistory={isZeroHistory} />
            </div>
          </Enter>
        </>
      )}
    </div>
  );
}
