"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Flame, Settings2, Sparkles, X } from "lucide-react";
import { CompanionCharacter } from "@/components/companion/CompanionCharacter";
import { CompanionSettings } from "@/components/companion/CompanionSettings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useGamification } from "@/features/gamification/use-gamification";
import {
  EMOTION_LABEL,
  getAthenaStage,
  type CompanionEmotion,
  type CompanionPreferences,
} from "@/lib/companion/companion-config";
import { clamp, pluralize } from "@/lib/utils";

export interface CompanionPanelProps {
  emotion: CompanionEmotion;
  message: string;
  reactionNonce: number;
  prefs: CompanionPreferences;
  onUpdatePrefs: (patch: Partial<CompanionPreferences>) => void;
  onToggleRest: () => void;
  onClose: () => void;
}

export function CompanionPanel({
  emotion,
  message,
  reactionNonce,
  prefs,
  onUpdatePrefs,
  onToggleRest,
  onClose,
}: CompanionPanelProps) {
  const prefersReduced = useReducedMotion();
  const [showSettings, setShowSettings] = useState(false);
  const { snapshot, hasRealProgress } = useGamification();

  const { xp, streak } = snapshot;
  const stage = getAthenaStage(xp.level);
  const span = Math.max(1, xp.nextLevelXp - xp.currentLevelXp);
  const earned = Math.max(0, xp.totalXp - xp.currentLevelXp);
  const pct = clamp(Math.round((earned / span) * 100), 0, 100);

  const suggestion =
    streak.todayMinutes > 0
      ? { text: "Keep your momentum with a focused review session.", href: "/study-plan", cta: "Open Study Plan" }
      : { text: "Try completing a short quiz today.", href: "/quizzes", cta: "Start a Quiz" };

  return (
    <motion.div
      role="dialog"
      aria-label="Athena learning companion"
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="mb-3 w-[320px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-line bg-surface shadow-xl"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-line-subtle bg-canvas/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-fg">Athena</span>
          <Badge tone="gold" className="text-[10px]">
            {EMOTION_LABEL[emotion]}
          </Badge>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-label="Companion settings"
            className="flex size-7 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <Settings2 className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close companion panel"
            className="flex size-7 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>

      <div className="p-4">
        {showSettings ? (
          <CompanionSettings
            prefs={prefs}
            emotion={emotion}
            onUpdatePrefs={onUpdatePrefs}
            onToggleRest={onToggleRest}
            onBack={() => setShowSettings(false)}
          />
        ) : (
          <div className="space-y-4">
            {/* Character + Greeting */}
            <div className="flex items-center gap-3">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas/80">
                <CompanionCharacter
                  emotion={emotion}
                  level={xp.level}
                  size="sm"
                  animated={prefs.animationsEnabled}
                  reactionNonce={reactionNonce}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs leading-5 text-fg">&ldquo;{message}&rdquo;</p>
                <p className="mt-1 font-mono text-[10px] text-fg-3">
                  Level {xp.level} · {stage.name}
                </p>
              </div>
            </div>

            {/* Real XP & Streak Metrics (zero fake values) */}
            <div className="rounded-xl border border-line bg-canvas/60 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-fg">
                  <Sparkles className="size-3.5 text-gold-ink" aria-hidden />
                  <span className="font-mono tabular">{xp.totalXp.toLocaleString()} XP</span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular text-fg-2">
                  <Flame
                    className={streak.currentStreak > 0 ? "size-3.5 text-warning" : "size-3.5 text-fg-3"}
                    aria-hidden
                  />
                  {pluralize(streak.currentStreak, "day")}
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="XP progress to next level"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
              >
                <div
                  className="h-full rounded-full bg-gold transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-fg-3">
                <span>{hasRealProgress ? "Verified XP" : "0 XP recorded yet"}</span>
                <span>Next: {xp.nextLevelXp.toLocaleString()} XP</span>
              </div>
            </div>

            {/* Contextual Suggestion */}
            <div className="rounded-xl border border-gold-line/60 bg-gold-tint/40 p-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-gold-ink">
                Next suggestion
              </p>
              <p className="mt-0.5 text-xs text-fg">{suggestion.text}</p>
              <Link
                href={suggestion.href}
                onClick={onClose}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-gold-ink hover:underline"
              >
                {suggestion.cta}
                <ArrowRight className="size-3" aria-hidden />
              </Link>
            </div>

            {/* Footer Link to Full Gamification Page */}
            <Button asChild variant="secondary" size="sm" className="w-full justify-between">
              <Link href="/gamification" onClick={onClose}>
                <span>Open Companion &amp; Rewards</span>
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </Button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
