"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  Coffee,
  Crosshair,
  Heart,
  Lock,
  MessageSquareQuote,
  RotateCcw,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import { CompanionCharacter } from "@/components/companion/CompanionCharacter";
import type { CompanionEmotion } from "@/lib/companion/companion-config";
import { PreviewBadge } from "@/components/preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { Tooltip } from "@/components/ui/tooltip";
import type { CompanionReaction } from "@/features/gamification/use-gamification";
import { COMPANION_EVOLUTIONS } from "@/mocks/gamification";
import { clamp, cn } from "@/lib/utils";
import type {
  CompanionActionType,
  CompanionMood,
  CompanionState,
  UserXpState,
} from "@/types/gamification";

const MOOD_TO_EMOTION: Record<CompanionMood, CompanionEmotion> = {
  focused: "thinking",
  energized: "happy",
  resting: "sleeping",
  celebrating: "celebrating",
  curious: "idle",
};

const MOOD_META: Record<CompanionMood, { label: string; tone: "gold" | "info" | "neutral" | "success" }> = {
  focused: { label: "Focused", tone: "info" },
  energized: { label: "Energized", tone: "gold" },
  resting: { label: "Resting", tone: "neutral" },
  celebrating: { label: "Celebrating", tone: "success" },
  curious: { label: "Curious", tone: "gold" },
};

const COMPANION_ACTIONS: {
  action: CompanionActionType;
  label: string;
  hint: string;
  icon: typeof MessageSquareQuote;
  navigates?: boolean;
}[] = [
  { action: "encourage", label: "Encourage", hint: "Scholarly tip", icon: MessageSquareQuote },
  { action: "train", label: "Train", hint: "Start a quiz", icon: Target, navigates: true },
  { action: "celebrate", label: "Celebrate", hint: "React to milestones", icon: Sparkles },
  { action: "rest", label: "Rest", hint: "Calm resting pose", icon: Coffee },
];

export interface CompanionCardProps {
  companion: CompanionState;
  xp: UserXpState;
  onAction: (action: CompanionActionType) => Promise<void> | void;
  lastReaction: CompanionReaction | null;
  isZeroHistory: boolean;
}

export function CompanionCard({
  companion,
  xp,
  onAction,
  lastReaction,
  isZeroHistory,
}: CompanionCardProps) {
  const [inspectLevel, setInspectLevel] = useState<number | null>(null);
  const [busyAction, setBusyAction] = useState<CompanionActionType | null>(null);

  const displayedLevel = inspectLevel ?? companion.level;
  const isInspectingOther = inspectLevel !== null && inspectLevel !== companion.level;
  const inspectedStage =
    COMPANION_EVOLUTIONS.find((s) => s.level === displayedLevel) ?? COMPANION_EVOLUTIONS[0];

  const isMaxLevel = companion.level >= COMPANION_EVOLUTIONS[COMPANION_EVOLUTIONS.length - 1].level;
  const levelSpan = Math.max(1, xp.nextLevelXp - xp.currentLevelXp);
  const levelEarned = Math.max(0, xp.totalXp - xp.currentLevelXp);
  const xpPercent = isMaxLevel ? 100 : clamp(Math.round((levelEarned / levelSpan) * 100), 0, 100);
  const xpRemaining = Math.max(0, xp.nextLevelXp - xp.totalXp);
  const nextStage = COMPANION_EVOLUTIONS.find((s) => s.level === companion.level + 1) ?? null;

  const moodInfo = MOOD_META[companion.mood];

  const vitals = [
    { key: "energy", label: "Energy", value: companion.energy, icon: Zap, barColor: "bg-gold" },
    { key: "happiness", label: "Happiness", value: companion.happiness, icon: Heart, barColor: "bg-champagne" },
    { key: "focus", label: "Focus", value: companion.focus, icon: Crosshair, barColor: "bg-ink" },
  ];

  async function handleAction(action: CompanionActionType) {
    if (busyAction) return;
    setBusyAction(action);
    try {
      setInspectLevel(null);
      await onAction(action);
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <Surface className="overflow-hidden">
      {/* Main Horizontal Split */}
      <div className="grid divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Athena Showcase Stage (elevated aura for Lv. 4 Gilded Savant & Lv. 5 Aegis Luminary) */}
        <div
          className={cn(
            "relative flex flex-col items-center justify-between overflow-hidden p-6 transition-colors duration-300 sm:p-7 lg:col-span-5",
            displayedLevel >= 5
              ? "bg-[radial-gradient(circle_at_50%_42%,rgba(245,185,27,0.16),rgba(249,248,244,0.92)_68%)]"
              : displayedLevel === 4
                ? "bg-[radial-gradient(circle_at_50%_44%,rgba(217,164,65,0.12),rgba(249,248,244,0.94)_66%)]"
                : "bg-canvas/60",
          )}
        >
          {displayedLevel >= 4 && (
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-x-0 top-0 h-[2px]",
                displayedLevel >= 5
                  ? "bg-gradient-to-r from-transparent via-gold to-transparent"
                  : "bg-gradient-to-r from-transparent via-gold/65 to-transparent",
              )}
            />
          )}

          <div className="relative flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge
                tone={displayedLevel >= 4 ? "gold" : "dark"}
                className={cn(
                  "font-mono tabular",
                  displayedLevel >= 5 && "ring-1 ring-gold/60 shadow-xs",
                )}
              >
                Lv. {displayedLevel}
              </Badge>
              <Badge tone={moodInfo.tone}>{moodInfo.label}</Badge>
            </div>
            <PreviewBadge feature="gamification" />
          </div>

          <div className="relative my-5 flex flex-col items-center">
            <CompanionCharacter
              emotion={MOOD_TO_EMOTION[companion.mood]}
              level={displayedLevel}
              size="lg"
              reactionNonce={lastReaction?.id ?? 0}
            />

            <div className="mt-3 text-center">
              <div className="flex items-center justify-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-fg">{companion.name}</h2>
                <span className="text-xs text-fg-3">·</span>
                <span
                  className={cn(
                    "text-sm font-semibold",
                    displayedLevel >= 5
                      ? "text-gold-ink"
                      : displayedLevel === 4
                        ? "text-[#8C6410]"
                        : "font-medium text-fg-2",
                  )}
                >
                  {inspectedStage.title}
                </span>
              </div>
              <p
                className={cn(
                  "mt-0.5 text-xs",
                  displayedLevel >= 4 ? "font-medium text-gold-ink/85" : "text-fg-3",
                )}
              >
                {inspectedStage.insignia}
              </p>
            </div>

            {isInspectingOther && (
              <div className="mt-3 flex items-center gap-2 rounded-full border border-dashed border-gold-line bg-gold-tint px-3 py-1 text-[11px] font-medium text-gold-ink">
                <span>
                  {displayedLevel > companion.level
                    ? `Previewing locked stage · ${inspectedStage.minXp.toLocaleString()} XP required`
                    : `Viewing unlocked stage Lv. ${displayedLevel}`}
                </span>
                <button
                  type="button"
                  onClick={() => setInspectLevel(null)}
                  className="inline-flex items-center gap-1 font-semibold underline decoration-gold-line underline-offset-2 hover:text-fg"
                >
                  <RotateCcw className="size-3" aria-hidden />
                  Current
                </button>
              </div>
            )}
          </div>

          {/* Evolution XP Bar */}
          <div className="w-full rounded-lg border border-line bg-surface p-3.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-fg">
                {isMaxLevel
                  ? "Final evolution reached"
                  : `Progress to ${nextStage?.title ?? `Lv. ${companion.level + 1}`}`}
              </span>
              <span className="font-mono font-medium tabular text-fg-2">
                {xp.totalXp.toLocaleString()} / {xp.nextLevelXp.toLocaleString()} XP
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="XP progress toward next evolution"
              aria-valuenow={xpPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-2"
            >
              <motion.div
                className="h-full rounded-full bg-gold"
                initial={{ width: 0 }}
                animate={{ width: `${xpPercent}%` }}
                transition={{ duration: 0.45, ease: [0.25, 1, 0.5, 1] }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-fg-3">
              {isMaxLevel
                ? `${companion.name} has attained Aegis Luminary status.`
                : isZeroHistory
                  ? `${xpRemaining.toLocaleString()} XP needed to evolve to Archive Fledgling.`
                  : `${xpRemaining.toLocaleString()} XP remaining to unlock ${nextStage?.insignia ?? "next stage"}.`}
            </p>
          </div>
        </div>

        {/* Right: Scholar Quote, Vitality Metrics, and Companion Actions */}
        <div className="flex flex-col justify-between gap-6 p-6 sm:p-7 lg:col-span-7">
          {/* Scholarly Quote */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow">Scholar Companion</p>
              {lastReaction && (
                <span className="font-mono text-[11px] text-gold-ink">
                  {lastReaction.note}
                </span>
              )}
            </div>
            <blockquote className="mt-2.5 rounded-lg border border-line bg-canvas/70 px-4 py-3.5">
              <div className="flex gap-3">
                <span className="mt-1 w-0.5 shrink-0 rounded-full bg-gold" aria-hidden />
                <p className="text-[14px] leading-6 text-fg">&ldquo;{companion.message}&rdquo;</p>
              </div>
            </blockquote>
          </div>

          {/* Vitality Bars */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-fg">Companion Vitality</h3>
              <span className="text-[11px] text-fg-3">Reflects recent study cadence &amp; care</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {vitals.map((vital) => {
                const Icon = vital.icon;
                return (
                  <div
                    key={vital.key}
                    className="rounded-lg border border-line-subtle bg-canvas/40 px-3.5 py-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-2">
                        <Icon className="size-3.5 text-fg-3" aria-hidden />
                        {vital.label}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular text-fg">
                        {vital.value}%
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={vital.label}
                      aria-valuenow={vital.value}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
                    >
                      <motion.div
                        className={cn("h-full rounded-full", vital.barColor)}
                        initial={false}
                        animate={{ width: `${clamp(vital.value, 0, 100)}%` }}
                        transition={{ duration: 0.35, ease: [0.25, 1, 0.5, 1] }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Actions */}
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-fg">Interact with Minerva</h3>
              <span className="text-[11px] text-fg-3">
                XP is awarded solely from verified learning activities
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {COMPANION_ACTIONS.map(({ action, label, hint, icon: Icon, navigates }) => {
                const isLast = lastReaction?.action === action;
                const displayLabel =
                  action === "rest" && companion.mood === "resting" ? "Wake up" : label;
                return (
                  <Button
                    key={action}
                    variant={isLast ? "primary" : "secondary"}
                    size="md"
                    loading={busyAction === action}
                    disabled={busyAction !== null && busyAction !== action}
                    onClick={() => handleAction(action)}
                    className="h-auto min-h-11 justify-between px-3.5 py-2.5 text-left transition-transform active:scale-[0.99]"
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      <Icon className={cn("size-4", isLast ? "text-gold" : "text-fg-2")} aria-hidden />
                      {displayLabel}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 font-mono text-[10px]",
                        isLast ? "text-white/75" : "text-fg-3",
                      )}
                    >
                      {hint}
                      {navigates && <ArrowUpRight className="size-3" aria-hidden />}
                    </span>
                  </Button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 5-Stage Evolution Roadmap Strip */}
      <div className="border-t border-line bg-surface px-6 py-4 sm:px-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <p className="eyebrow">Evolution Roadmap</p>
            <span className="text-xs text-fg-3">· Select any stage to inspect its insignia</span>
          </div>
          <span className="font-mono text-[11px] tabular text-fg-2">
            Stage {companion.level} of {COMPANION_EVOLUTIONS.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {COMPANION_EVOLUTIONS.map((stage) => {
            const unlocked = companion.level >= stage.level;
            const isCurrent = companion.level === stage.level;
            const isSelected = displayedLevel === stage.level;

            return (
              <Tooltip
                key={stage.level}
                content={`${stage.title} (${stage.minXp.toLocaleString()} XP) — ${stage.description}`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setInspectLevel((prev) =>
                      prev === stage.level || (prev === null && isCurrent) ? null : stage.level,
                    )
                  }
                  aria-pressed={isSelected}
                  className={cn(
                    "group flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-colors",
                    isSelected
                      ? "border-gold-line bg-gold-tint/70 shadow-xs"
                      : unlocked
                        ? "border-line bg-surface hover:border-[#d4d4d0] hover:bg-canvas"
                        : "border-dashed border-line bg-canvas/50 text-fg-3 hover:border-[#d4d4d0] hover:text-fg-2",
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={cn(
                        "font-mono text-[11px] font-semibold tabular",
                        isCurrent || isSelected ? "text-gold-ink" : unlocked ? "text-fg" : "text-fg-3",
                      )}
                    >
                      Lv. {stage.level}
                    </span>
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-medium text-gold">
                        Active
                      </span>
                    ) : unlocked ? (
                      <span className="flex size-4 items-center justify-center rounded-full bg-gold-tint text-gold-ink">
                        <Check className="size-2.5" strokeWidth={3} aria-hidden />
                      </span>
                    ) : (
                      <Lock className="size-3 text-fg-3" aria-hidden />
                    )}
                  </div>
                  <span
                    className={cn(
                      "mt-1 truncate text-xs font-medium",
                      unlocked ? "text-fg" : "text-fg-2",
                    )}
                  >
                    {stage.title}
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] tabular text-fg-3">
                    {stage.minXp.toLocaleString()} XP
                  </span>
                </button>
              </Tooltip>
            );
          })}
        </div>
      </div>
    </Surface>
  );
}
