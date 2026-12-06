"use client";

import { motion } from "motion/react";
import { Award, BookOpen, CheckCircle2, Flame, Sparkles } from "lucide-react";
import { PreviewBadge } from "@/components/preview";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { SectionHeader, Surface } from "@/components/ui/surface";
import { PROVISIONAL_XP_RULES } from "@/mocks/gamification";
import { clamp, timeAgo } from "@/lib/utils";
import type { UserXpState, XpTransaction } from "@/types/gamification";

const SOURCE_ICON: Record<XpTransaction["source"], typeof Award> = {
  quiz: Award,
  study_session: BookOpen,
  daily_goal: CheckCircle2,
  streak_milestone: Flame,
};

export interface XpLevelCardProps {
  xp: UserXpState;
  isZeroHistory: boolean;
}

export function XpLevelCard({ xp, isZeroHistory }: XpLevelCardProps) {
  const span = Math.max(1, xp.nextLevelXp - xp.currentLevelXp);
  const earnedInLevel = Math.max(0, xp.totalXp - xp.currentLevelXp);
  const pct = clamp(Math.round((earnedInLevel / span) * 100), 0, 100);
  const needed = Math.max(0, xp.nextLevelXp - xp.totalXp);

  return (
    <Surface className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-line p-5 sm:p-6">
        <SectionHeader
          eyebrow="Experience & Leveling"
          title="Academic XP Ledger"
          description="XP is granted strictly from verified study blocks, daily goals, and concept quizzes."
          action={<PreviewBadge feature="gamification" />}
        />

        {/* Metric summary strip */}
        <div className="mt-5 grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-canvas/50">
          <div className="px-3.5 py-3">
            <p className="text-[11px] font-medium text-fg-3">Current Level</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular text-fg">Lv. {xp.level}</p>
            <p className="truncate text-[11px] text-fg-2">{xp.levelTitle}</p>
          </div>
          <div className="px-3.5 py-3">
            <p className="text-[11px] font-medium text-fg-3">Total XP</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular text-fg">
              {xp.totalXp.toLocaleString()}
            </p>
            <p className="text-[11px] text-fg-2">Verified points</p>
          </div>
          <div className="px-3.5 py-3">
            <p className="text-[11px] font-medium text-fg-3">To Next Level</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular text-gold-ink">
              {needed.toLocaleString()}
            </p>
            <p className="text-[11px] text-fg-2">Target {xp.nextLevelXp.toLocaleString()} XP</p>
          </div>
        </div>

        {/* Animated progress bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-fg-2">
              Level {xp.level} progress ({earnedInLevel.toLocaleString()} / {span.toLocaleString()} XP)
            </span>
            <span className="font-mono font-semibold tabular text-fg">{pct}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Current level XP progress"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-2"
          >
            <motion.div
              className="h-full rounded-full bg-gold"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.45, ease: [0.25, 1, 0.5, 1] }}
            />
          </div>
        </div>
      </div>

      {/* Provisional XP Reward Rules */}
      <div className="border-b border-line bg-canvas/40 px-5 py-4 sm:px-6">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-fg">XP Reward Schedule</h3>
          <Badge tone="neutral" className="border-dashed text-[10px]">
            Provisional rules
          </Badge>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PROVISIONAL_XP_RULES.map((rule) => {
            const Icon = SOURCE_ICON[rule.source];
            return (
              <div
                key={rule.source}
                className="flex items-center justify-between gap-2 rounded-md border border-line-subtle bg-surface px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Icon className="size-3.5 shrink-0 text-fg-3" aria-hidden />
                  <span className="truncate text-xs font-medium text-fg">{rule.label}</span>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold tabular text-gold-ink">
                  +{rule.amount} XP
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent XP Transactions */}
      <div className="flex-1 p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-fg">Recent XP Activity</h3>
          <span className="font-mono text-[11px] tabular text-fg-3">
            {xp.transactions.length} {xp.transactions.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        {isZeroHistory || xp.transactions.length === 0 ? (
          <EmptyState
            compact
            icon={Sparkles}
            title="No XP earned yet"
            description="Complete a focused reading session or concept-grounded quiz to record your first verified XP entry."
            className="rounded-lg border border-dashed border-line bg-canvas/50"
          />
        ) : (
          <ul className="divide-y divide-line-subtle rounded-lg border border-line">
            {xp.transactions.map((tx) => {
              const Icon = SOURCE_ICON[tx.source];
              return (
                <li key={tx.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-fg-2">
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-fg">{tx.label}</p>
                      <p className="text-[11px] text-fg-3">{timeAgo(tx.createdAt)}</p>
                    </div>
                  </div>
                  <Badge tone="gold" className="shrink-0 font-mono tabular">
                    +{tx.amount} XP
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Surface>
  );
}
