"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Info,
  Moon,
  Network,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { MasteryBadge } from "@/components/analytics/mastery-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StudyPlanItem } from "@/features/recommendations/use-study-plan";
import { cn, pluralize } from "@/lib/utils";

const PRIORITY_BADGE: Record<
  StudyPlanItem["priority"],
  { label: string; tone: "danger" | "warning" | "info" | "gold" }
> = {
  high: { label: "High priority", tone: "danger" },
  medium: { label: "Medium priority", tone: "warning" },
  diagnostic: { label: "Diagnostic", tone: "info" },
  custom: { label: "Custom block", tone: "gold" },
};

function formatWhyRecommended(item: StudyPlanItem): string {
  if (item.isCustom) return item.reason;
  if (!item.conceptName) return item.reason;
  if (item.reason.startsWith(item.conceptName)) return item.reason;
  const trimmed = item.reason.trim();
  const lowered =
    trimmed.startsWith("Unknown") || trimmed.startsWith("Beta")
      ? trimmed
      : trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
  return `${item.conceptName} — Recommended because ${lowered}`;
}

function getActionMeta(item: StudyPlanItem): {
  label: string;
  href: string;
  icon: typeof BookOpen;
} {
  const conceptQuery = item.conceptId
    ? `&conceptId=${encodeURIComponent(item.conceptId)}`
    : "";

  if (item.action === "diagnostic") {
    return {
      label: "Start Diagnostic",
      href: `/quizzes?courseId=${encodeURIComponent(item.courseId)}${conceptQuery}&mode=diagnostic`,
      icon: Sparkles,
    };
  }
  if (item.action === "quiz") {
    return {
      label: "Launch Quiz",
      href: `/quizzes?courseId=${encodeURIComponent(item.courseId)}${conceptQuery}`,
      icon: Target,
    };
  }
  if (!item.documentId) {
    return {
      label: "Start Session",
      href: "/workspace",
      icon: BookOpen,
    };
  }

  const params = new URLSearchParams();
  const conceptLabel = item.conceptName ?? item.title;
  if (conceptLabel) params.set("concept", conceptLabel);
  if (item.currentMastery !== null) params.set("mastery", String(item.currentMastery));
  params.set("autostart", "1");

  return {
    label: "Start Session",
    href: `/workspace/${encodeURIComponent(item.documentId)}?${params.toString()}`,
    icon: BookOpen,
  };
}

export function StudyPlanItemCard({
  item,
  stepNumber,
  isLast,
  onToggleComplete,
  onToggleSnooze,
  onRemoveCustom,
}: {
  item: StudyPlanItem;
  stepNumber: number;
  isLast: boolean;
  onToggleComplete: (id: string) => void;
  onToggleSnooze: (id: string) => void;
  onRemoveCustom: (id: string) => void;
}) {
  const priorityMeta = PRIORITY_BADGE[item.priority];
  const actionMeta = getActionMeta(item);
  const ActionIcon = actionMeta.icon;
  const isUnknown = !item.isCustom && item.masteryState === "unknown";
  const missingObs = Math.max(0, item.requiredObservations - item.observations);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, transition: { duration: 0.16 } }}
      transition={{ duration: 0.24, ease: [0.25, 1, 0.5, 1] }}
      className="relative flex gap-3.5 sm:gap-4"
    >
      {/* Left Numbered Vertical Rail */}
      <div className="flex flex-col items-center pt-4">
        <div
          aria-hidden
          className={cn(
            "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold tabular transition-colors",
            item.completed
              ? "border-success bg-success text-white"
              : item.snoozed
                ? "border-line bg-surface-2 text-fg-3"
                : item.priority === "high"
                  ? "border-gold bg-gold-tint text-gold-ink ring-4 ring-gold/15"
                  : "border-line bg-surface text-fg",
          )}
        >
          {item.completed ? (
            <Check className="size-3.5" strokeWidth={2.75} />
          ) : item.snoozed ? (
            <Moon className="size-3" />
          ) : (
            stepNumber
          )}
        </div>
        {!isLast && (
          <div
            aria-hidden
            className={cn(
              "mt-1.5 w-px flex-1",
              item.completed ? "bg-success/35" : "bg-line",
            )}
          />
        )}
      </div>

      {/* Study Activity Surface */}
      <article
        className={cn(
          "mb-4 flex-1 rounded-xl border bg-surface p-4 shadow-xs transition-[border-color,opacity,background-color] sm:p-5",
          item.completed
            ? "border-line-subtle bg-canvas/55 opacity-80"
            : item.snoozed
              ? "border-dashed border-line bg-canvas/40"
              : item.priority === "high"
                ? "border-line hover:border-gold-line"
                : "border-line hover:border-[#d4d4d0]",
        )}
      >
        {/* Top Metadata Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={priorityMeta.tone}>{priorityMeta.label}</Badge>
            <span className="font-mono text-xs font-medium text-fg-2">
              {item.courseCode}
            </span>
            <span aria-hidden className="text-fg-3">
              ·
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-fg-2 tabular">
              <Clock className="size-3 text-fg-3" aria-hidden />~{item.minutes} min
            </span>
            {item.snoozed && item.snoozedLabel && (
              <Badge tone="neutral">Snoozed · {item.snoozedLabel}</Badge>
            )}
            {item.isCustom && item.daySlot && (
              <Badge tone="neutral">{item.daySlot}</Badge>
            )}
          </div>

          {/* Concept Mastery Indicator (System recommendations only) */}
          {!item.isCustom && (
            <div className="flex items-center gap-2">
              <MasteryBadge state={item.masteryState} />
              {isUnknown ? (
                <span className="font-mono text-[11px] text-fg-3 tabular">
                  {item.observations}/{item.requiredObservations} obs
                </span>
              ) : (
                item.currentMastery !== null && (
                  <span className="font-mono text-xs font-medium text-fg-2 tabular">
                    {item.currentMastery}%
                    {item.targetMastery !== null && (
                      <span className="text-fg-3"> → {item.targetMastery}%</span>
                    )}
                  </span>
                )
              )}
            </div>
          )}
        </div>

        {/* Title & Study Objective */}
        <div className="mt-3">
          <h3
            className={cn(
              "text-[15.5px] font-semibold leading-6 tracking-[-0.015em] text-fg",
              item.completed && "line-through decoration-fg-3",
            )}
          >
            {item.title}
          </h3>
          <p className="mt-1 text-[13px] leading-5 text-fg-2">
            <span className="font-medium text-fg">Study objective:</span>{" "}
            {item.objective}
          </p>
        </div>

        {/* Explicit "Why recommended" Callout */}
        <div
          className={cn(
            "mt-3.5 rounded-lg border-l-2 px-3.5 py-2.5 text-[12.5px] leading-5",
            item.isCustom
              ? "border-gold-line bg-gold-tint/40 text-fg-2"
              : item.priority === "high"
                ? "border-danger bg-danger-bg/45 text-fg-2"
                : item.priority === "diagnostic"
                  ? "border-info bg-info-bg/55 text-fg-2"
                  : "border-gold bg-canvas text-fg-2",
          )}
        >
          <p className="flex items-start gap-2">
            <Info
              className={cn(
                "mt-0.5 size-3.5 shrink-0",
                item.priority === "high"
                  ? "text-danger-ink"
                  : item.priority === "diagnostic"
                    ? "text-info-ink"
                    : "text-gold-ink",
              )}
              aria-hidden
            />
            <span>
              <span className="font-semibold text-fg">
                {item.isCustom ? "Scheduled block: " : "Why recommended: "}
              </span>
              {formatWhyRecommended(item)}
              {isUnknown && (
                <span className="ml-1 text-fg-3">
                  (Needs {pluralize(missingObs, "more observation")} — unknown is not 0%.)
                </span>
              )}
            </span>
          </p>
        </div>

        {/* Action Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-line-subtle pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {!item.completed && (
              <Button
                variant={item.priority === "high" ? "gold" : "primary"}
                size="sm"
                asChild
              >
                <Link href={actionMeta.href}>
                  <ActionIcon className="size-3.5" aria-hidden />
                  {actionMeta.label}
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </Button>
            )}

            {item.conceptId && (
              <Button variant="ghost" size="sm" asChild>
                <Link
                  href={`/knowledge-map?concept=${encodeURIComponent(item.conceptId)}`}
                >
                  <Network className="size-3.5" aria-hidden />
                  Inspect on Map
                </Link>
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!item.completed && (
              <Button
                variant="secondary"
                size="xs"
                onClick={() => onToggleSnooze(item.id)}
                aria-pressed={item.snoozed}
              >
                {item.snoozed ? (
                  <>
                    <RotateCcw className="size-3" aria-hidden />
                    Restore
                  </>
                ) : (
                  <>
                    <Moon className="size-3" aria-hidden />
                    Snooze
                  </>
                )}
              </Button>
            )}

            <Button
              variant={item.completed ? "secondary" : "ghost"}
              size="xs"
              onClick={() => onToggleComplete(item.id)}
              aria-pressed={item.completed}
              className={cn(
                !item.completed &&
                  "border border-line text-fg hover:border-success/40 hover:bg-success-bg/60 hover:text-success",
              )}
            >
              <Check className="size-3.5" aria-hidden />
              {item.completed ? "Completed · Undo" : "Mark complete"}
            </Button>

            {item.isCustom && (
              <Button
                variant="danger-ghost"
                size="icon-xs"
                onClick={() => onRemoveCustom(item.id)}
                aria-label={`Remove custom study block: ${item.title}`}
                title="Remove custom block"
              >
                <Trash2 className="size-3.5" aria-hidden />
              </Button>
            )}
          </div>
        </div>
      </article>
    </motion.li>
  );
}
