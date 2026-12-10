"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  Compass,
  Flame,
  Lock,
  Shield,
  Sparkles,
  Target,
} from "lucide-react";
import { PreviewBadge } from "@/components/preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/controls";
import { Dialog, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/states";
import { SectionHeader, Surface } from "@/components/ui/surface";
import { TabList, Tabs } from "@/components/ui/tabs";
import { clamp, cn, formatDate } from "@/lib/utils";
import type { BadgeCategory, BadgeDto } from "@/types/gamification";

type FilterValue = "all" | BadgeCategory;

const CATEGORY_LABELS: Record<FilterValue, string> = {
  all: "All",
  consistency: "Consistency",
  assessment: "Assessment",
  mastery: "Mastery",
  exploration: "Exploration",
  progress: "Progress",
};

const FILTER_ORDER: FilterValue[] = [
  "all",
  "consistency",
  "assessment",
  "mastery",
  "exploration",
  "progress",
];

const BADGE_ICON: Record<BadgeDto["icon"], typeof Award> = {
  flame: Flame,
  award: Award,
  brain: Brain,
  compass: Compass,
  sparkles: Sparkles,
  target: Target,
  book: BookOpen,
  shield: Shield,
};

export interface BadgesGalleryProps {
  badges: BadgeDto[];
  isZeroHistory: boolean;
}

export function BadgesGallery({ badges, isZeroHistory }: BadgesGalleryProps) {
  const prefersReduced = useReducedMotion();
  const [category, setCategory] = useState<FilterValue>("all");
  const [selectedBadge, setSelectedBadge] = useState<BadgeDto | null>(null);

  const unlockedCount = useMemo(() => badges.filter((b) => b.unlocked).length, [badges]);

  const tabItems = useMemo(
    () =>
      FILTER_ORDER.map((value) => ({
        value,
        label: CATEGORY_LABELS[value],
        count:
          value === "all"
            ? badges.length
            : badges.filter((b) => b.category === value).length,
      })),
    [badges],
  );

  const filtered = useMemo(() => {
    const list =
      category === "all" ? badges : badges.filter((b) => b.category === category);
    return [...list].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  }, [badges, category]);

  const SelectedIcon = selectedBadge ? BADGE_ICON[selectedBadge.icon] : Award;
  const selectedPct = selectedBadge
    ? clamp(
        Math.round(
          (selectedBadge.progressCurrent / Math.max(1, selectedBadge.progressTarget)) * 100,
        ),
        0,
        100,
      )
    : 0;

  return (
    <Surface className="overflow-hidden">
      <div className="border-b border-line p-5 sm:p-6">
        <SectionHeader
          eyebrow="Academic Milestones"
          title="Badges & Distinctions"
          description={
            isZeroHistory
              ? "All 8 distinctions begin locked at 0 progress until verified study sessions and evaluations are recorded."
              : `${unlockedCount} of ${badges.length} distinctions unlocked across five academic dimensions.`
          }
          action={
            <div className="flex items-center gap-2">
              <Badge tone="neutral" className="font-mono tabular">
                {unlockedCount} / {badges.length} unlocked
              </Badge>
              <PreviewBadge feature="gamification" />
            </div>
          }
        />

        <div className="mt-4">
          <Tabs value={category} onValueChange={(v) => setCategory(v as FilterValue)}>
            <TabList
              value={category}
              items={tabItems}
              variant="pill"
              aria-label="Filter badges by category"
            />
          </Tabs>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {filtered.length === 0 ? (
          <EmptyState
            compact
            icon={Award}
            title="No badges in this category"
            description="Select another category to view available milestones."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filtered.map((badge) => {
              const Icon = BADGE_ICON[badge.icon];
              const pct = clamp(
                Math.round(
                  (badge.progressCurrent / Math.max(1, badge.progressTarget)) * 100,
                ),
                0,
                100,
              );

              return (
                <motion.button
                  key={badge.id}
                  type="button"
                  whileHover={prefersReduced ? undefined : { y: -2 }}
                  whileTap={prefersReduced ? undefined : { scale: 0.99 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  onClick={() => setSelectedBadge(badge)}
                  className={cn(
                    "group flex h-full flex-col justify-between rounded-xl border p-4 text-left transition-[border-color,background-color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-gold",
                    badge.unlocked
                      ? "border-line bg-surface shadow-xs hover:border-gold-line hover:bg-gold-tint/25 hover:shadow-sm"
                      : "border-dashed border-line bg-canvas/55 hover:border-[#d2d2ce] hover:bg-canvas",
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          "flex size-10 items-center justify-center rounded-lg border transition-colors",
                          badge.unlocked
                            ? "border-gold-line bg-gold-tint text-gold-ink"
                            : "border-line bg-surface text-fg-3",
                        )}
                      >
                        <Icon className="size-4" strokeWidth={1.8} aria-hidden />
                      </span>

                      {badge.unlocked ? (
                        <Badge tone="gold" className="text-[10px]">
                          <CheckCircle2 className="size-3" aria-hidden />
                          Unlocked
                        </Badge>
                      ) : (
                        <Badge tone="neutral" className="text-[10px]">
                          <Lock className="size-2.5" aria-hidden />
                          Locked
                        </Badge>
                      )}
                    </div>

                    <div className="mt-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-fg-3">
                        {CATEGORY_LABELS[badge.category]}
                      </p>
                      <h3
                        className={cn(
                          "mt-0.5 text-[14px] font-semibold leading-5",
                          badge.unlocked ? "text-fg" : "text-fg-2",
                        )}
                      >
                        {badge.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-4.5 text-fg-2">
                        {badge.requirement}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-line-subtle">
                    {badge.unlocked ? (
                      <div className="flex items-center justify-between text-[11px] text-fg-2">
                        <span>Earned</span>
                        <span className="font-mono tabular text-fg">
                          {badge.unlockedAt ? formatDate(badge.unlockedAt) : "—"}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-fg-3">Progress</span>
                          <span className="font-mono font-medium tabular text-fg-2">
                            {badge.progressCurrent} / {badge.progressTarget}
                          </span>
                        </div>
                        <Progress
                          value={pct}
                          label={`${badge.title} progress`}
                          className="mt-1.5 h-1.5"
                          barClassName="bg-champagne"
                        />
                      </div>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      {/* Badge Detail Dialog */}
      <Dialog
        open={selectedBadge !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedBadge(null);
        }}
      >
        <DialogContent
          title={selectedBadge?.title ?? "Badge Details"}
          description={selectedBadge?.description}
        >
          {selectedBadge && (
            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-3.5 rounded-lg border border-line bg-canvas/60 p-4">
                <span
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-xl border",
                    selectedBadge.unlocked
                      ? "border-gold-line bg-gold-tint text-gold-ink"
                      : "border-line bg-surface text-fg-3",
                  )}
                >
                  <SelectedIcon className="size-5" strokeWidth={1.8} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={selectedBadge.unlocked ? "gold" : "neutral"}>
                      {selectedBadge.unlocked ? "Unlocked" : "Locked"}
                    </Badge>
                    <Badge tone="neutral">{CATEGORY_LABELS[selectedBadge.category]}</Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-fg-2">
                    {selectedBadge.unlocked && selectedBadge.unlockedAt
                      ? `Unlocked on ${formatDate(selectedBadge.unlockedAt)}`
                      : "Not unlocked yet — progress updates from verified study records."}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-line p-4">
                <p className="eyebrow">Requirement</p>
                <p className="mt-1 text-sm font-medium text-fg">{selectedBadge.requirement}</p>

                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-fg-2">Recorded progress</span>
                    <span className="font-mono font-semibold tabular text-fg">
                      {selectedBadge.progressCurrent} / {selectedBadge.progressTarget} ({selectedPct}%)
                    </span>
                  </div>
                  <Progress
                    value={selectedPct}
                    label={`${selectedBadge.title} completion`}
                    className="mt-1.5 h-2"
                    barClassName={selectedBadge.unlocked ? "bg-gold" : "bg-champagne"}
                  />
                </div>
              </div>

              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">Close</Button>
                </DialogClose>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Surface>
  );
}
