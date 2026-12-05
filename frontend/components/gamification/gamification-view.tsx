"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Sparkles } from "lucide-react";
import { BadgesGallery } from "@/components/gamification/badges-gallery";
import { CompanionCard } from "@/components/gamification/companion-card";
import { StreakWidget } from "@/components/gamification/streak-widget";
import { XpLevelCard } from "@/components/gamification/xp-level-card";
import { Enter } from "@/components/motion";
import { LearnerModeSwitch, PreviewBanner } from "@/components/preview";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/surface";
import { useGamification } from "@/features/gamification/use-gamification";

export function GamificationView() {
  const { snapshot, isZeroHistory, performAction, lastReaction } = useGamification();

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow="Companion & Rewards"
          title="Minerva & Study Milestones"
          description="Track your academic cadence, verified XP progression, unlocked distinctions, and scholar companion evolution."
          actions={<LearnerModeSwitch />}
        />
      </Enter>

      <PreviewBanner feature="gamification" />

      {isZeroHistory && (
        <div
          role="status"
          className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-gold-line bg-gold-tint text-gold-ink">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-fg">
                New scholar baseline — 0 XP &amp; 0-day streak
              </p>
              <p className="mt-0.5 text-[13px] leading-5 text-fg-2">
                Minerva starts at Level 1 (Hatchling Scribe) with zero recorded history. Study from your uploaded PDFs or complete a concept evaluation to begin earning milestones honestly.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/documents">
                <BookOpen className="size-3.5" aria-hidden />
                Library
              </Link>
            </Button>
            <Button asChild variant="gold" size="sm">
              <Link href="/quizzes">
                Start a Quiz
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      )}

      {/* 1. Hero Companion Showcase & 5-Stage Evolution Roadmap */}
      <CompanionCard
        companion={snapshot.companion}
        xp={snapshot.xp}
        onAction={performAction}
        lastReaction={lastReaction}
        isZeroHistory={isZeroHistory}
      />

      {/* 2. Asymmetric Cadence & XP Ledger Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <StreakWidget streak={snapshot.streak} isZeroHistory={isZeroHistory} />
        </div>
        <div className="lg:col-span-7">
          <XpLevelCard xp={snapshot.xp} isZeroHistory={isZeroHistory} />
        </div>
      </div>

      {/* 3. Filterable Badges & Distinctions Gallery */}
      <BadgesGallery badges={snapshot.badges} isZeroHistory={isZeroHistory} />
    </div>
  );
}
