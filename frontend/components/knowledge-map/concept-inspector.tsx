"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  GitBranch,
  HelpCircle,
  LineChart,
  LocateFixed,
  Sparkles,
  Target,
} from "lucide-react";
import { ConfidenceMeter, MasteryBadge } from "@/components/analytics/mastery-badges";
import { ConceptSparkline } from "@/components/analytics/sparkline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import type {
  ConceptEdge,
  EnrichedConcept,
} from "@/features/analytics/use-learner-model";
import { MIN_OBSERVATIONS } from "@/lib/mastery";
import { cn, formatDate, pluralize } from "@/lib/utils";
import type { MasteryState } from "@/types/learning";

const DOT_COLOR: Record<MasteryState, string> = {
  high: "bg-mastery-high",
  developing: "bg-mastery-developing",
  low: "bg-mastery-low",
  unknown: "border border-dashed border-fg-3 bg-surface",
};

export function ConceptInspector({
  concept,
  conceptById,
  edges,
  onSelectConcept,
  onFocusOnMap,
  compact = false,
}: {
  concept: EnrichedConcept | null;
  conceptById: Map<string, EnrichedConcept>;
  edges: ConceptEdge[];
  onSelectConcept: (conceptId: string) => void;
  onFocusOnMap?: (conceptId: string) => void;
  compact?: boolean;
}) {
  if (!concept) {
    return (
      <div className="flex h-full flex-col justify-center rounded-xl border border-line bg-surface p-6 shadow-xs">
        <EmptyState
          compact
          icon={Compass}
          title="Select a concept node"
          description="Click any concept in the Knowledge Atlas or use search to inspect calibrated mastery, evidence depth, and connected concepts."
        />
      </div>
    );
  }

  const isUnknown = concept.state === "unknown";
  const missingObservations = Math.max(0, MIN_OBSERVATIONS - concept.observations);

  const relatedConcepts = concept.neighbors
    .map((id) => conceptById.get(id))
    .filter((c): c is EnrichedConcept => Boolean(c));

  const crossCourseBridges = edges.filter(
    (e) =>
      e.crossCourse &&
      Boolean(e.bridgeNote) &&
      (e.source === concept.id || e.target === concept.id),
  );

  const quizHref = isUnknown
    ? `/quizzes?courseId=${encodeURIComponent(concept.courseId)}&conceptId=${encodeURIComponent(concept.id)}&mode=diagnostic`
    : `/quizzes?courseId=${encodeURIComponent(concept.courseId)}&conceptId=${encodeURIComponent(concept.id)}`;

  const workspaceHref = `/workspace/demo-cs229?concept=${encodeURIComponent(concept.id)}`;

  return (
    <aside
      aria-label={`Concept inspector: ${concept.name}`}
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xs",
        compact && "border-0 shadow-none",
      )}
    >
      {/* Header */}
      <div className={cn("border-b border-line-subtle", compact ? "pb-4" : "p-5")}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral" className="font-mono text-[10.5px]">
              {concept.courseCode}
            </Badge>
            <MasteryBadge state={concept.state} />
          </div>

          {onFocusOnMap && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => onFocusOnMap(concept.id)}
              aria-label={`Center map on ${concept.name}`}
              title="Center on map"
            >
              <LocateFixed className="size-3.5" aria-hidden />
            </Button>
          )}
        </div>

        <h2 className="mt-2.5 text-[18px] font-semibold leading-6 tracking-[-0.02em] text-fg">
          {concept.name}
        </h2>
        <p className="mt-1 text-xs text-fg-2">
          {concept.courseTitle} ·{" "}
          <span className="text-fg-3">
            {concept.lastPracticed
              ? `Practiced ${formatDate(concept.lastPracticed)}`
              : "Not yet practiced"}
          </span>
        </p>
      </div>

      {/* Mastery vs. Confidence — explicitly separated axes */}
      <div
        className={cn(
          "grid grid-cols-2 divide-x divide-line-subtle border-b border-line-subtle bg-canvas/45",
          compact ? "rounded-lg border my-3" : "",
        )}
      >
        {/* Mastery Axis */}
        <div className="p-4">
          <p className="eyebrow">Mastery</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={cn(
                "font-mono text-2xl font-semibold tracking-tight tabular",
                isUnknown
                  ? "text-fg-3"
                  : concept.state === "high"
                    ? "text-success"
                    : concept.state === "developing"
                      ? "text-warning-ink"
                      : "text-danger-ink",
              )}
            >
              {isUnknown || concept.accuracy === null ? "—" : `${concept.accuracy}%`}
            </span>
          </div>
          <p className="mt-1 text-[11.5px] leading-4 text-fg-2">
            {isUnknown
              ? `Uncalibrated · needs ${pluralize(missingObservations, "more observation")}`
              : "Demonstrated accuracy"}
          </p>
        </div>

        {/* Confidence Axis */}
        <div className="p-4">
          <p className="eyebrow">Confidence</p>
          <div className="mt-2">
            <ConfidenceMeter level={concept.confidence} />
          </div>
          <p className="mt-2 font-mono text-[11.5px] text-fg-2 tabular">
            {pluralize(concept.observations, "observation")}
          </p>
        </div>
      </div>

      {/* Epistemic Notice when Unknown */}
      {isUnknown && (
        <div
          className={cn(
            "flex items-start gap-2.5 border-b border-line-subtle bg-surface-2/60 text-xs leading-5 text-fg-2",
            compact ? "mb-3 rounded-lg border px-3.5 py-2.5" : "px-5 py-3",
          )}
        >
          <HelpCircle className="mt-0.5 size-3.5 shrink-0 text-fg-3" aria-hidden />
          <p>
            <strong className="font-medium text-fg">Unknown is not 0%.</strong>{" "}
            Athenia requires at least {MIN_OBSERVATIONS} observations before estimating mastery.
            Complete {pluralize(missingObservations, "more check")} to calibrate.
          </p>
        </div>
      )}

      {/* Recent Accuracy Trajectory */}
      <div className={cn("border-b border-line-subtle", compact ? "py-3.5" : "px-5 py-4")}>
        <div className="flex items-center justify-between gap-2">
          <span className="eyebrow">Recent Accuracy Trend</span>
          {!isUnknown && concept.delta !== null && (
            <span
              className={cn(
                "font-mono text-[11px] font-medium tabular",
                concept.delta > 0
                  ? "text-success"
                  : concept.delta < 0
                    ? "text-danger-ink"
                    : "text-fg-2",
              )}
            >
              {concept.delta > 0 ? `+${concept.delta}%` : `${concept.delta}%`} over{" "}
              {concept.recent.length} checks
            </span>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-4">
          <ConceptSparkline
            samples={concept.recent}
            state={concept.state}
            width={120}
            height={30}
          />
          {!isUnknown && concept.recent.length > 0 ? (
            <div className="flex flex-wrap justify-end gap-1 font-mono text-[11px] text-fg-2 tabular">
              {concept.recent.map((score, idx) => (
                <span
                  key={idx}
                  className={cn(
                    "rounded bg-surface-2 px-1.5 py-0.5",
                    idx === concept.recent.length - 1 && "bg-ink text-white",
                  )}
                >
                  {score}%
                </span>
              ))}
            </div>
          ) : (
            <span className="text-xs text-fg-3">
              Waiting for {MIN_OBSERVATIONS} calibrated samples
            </span>
          )}
        </div>
      </div>

      {/* Related Concepts & Cross-Course Bridges */}
      <div className={cn("border-b border-line-subtle", compact ? "py-3.5" : "px-5 py-4")}>
        <div className="flex items-center justify-between">
          <span className="eyebrow">Related Concepts</span>
          <span className="font-mono text-[11px] text-fg-3 tabular">
            {relatedConcepts.length} linked
          </span>
        </div>

        {relatedConcepts.length === 0 ? (
          <p className="mt-2 text-xs text-fg-3">No linked prerequisites recorded.</p>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {relatedConcepts.map((rel) => {
              const isCross = rel.courseId !== concept.courseId;
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectConcept(rel.id)}
                  className={cn(
                    "group inline-flex min-h-[30px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-left text-xs font-medium transition-colors",
                    isCross
                      ? "border-gold-line/90 bg-gold-tint/55 text-fg hover:bg-gold-tint"
                      : "border-line bg-surface text-fg hover:border-[#cfcfca] hover:bg-canvas",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("size-2 shrink-0 rounded-full", DOT_COLOR[rel.state])}
                  />
                  <span className="truncate">{rel.name}</span>
                  {isCross && (
                    <span className="font-mono text-[10px] text-gold-ink">
                      {rel.courseCode}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {crossCourseBridges.length > 0 && (
          <div className="mt-3 space-y-2">
            {crossCourseBridges.map((bridge) => {
              const peerId =
                bridge.source === concept.id ? bridge.target : bridge.source;
              const peer = conceptById.get(peerId);
              return (
                <div
                  key={bridge.id}
                  className="rounded-lg border border-gold-line/70 bg-gold-tint/45 px-3 py-2 text-xs leading-5 text-fg-2"
                >
                  <p className="flex items-center gap-1.5 font-medium text-gold-ink">
                    <GitBranch className="size-3.5 shrink-0" aria-hidden />
                    Bridge to {peer ? `${peer.courseCode} · ${peer.name}` : peerId}
                  </p>
                  <p className="mt-0.5 text-[12px] text-fg-2">{bridge.bridgeNote}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recommended Activities */}
      <div className={cn("space-y-2.5", compact ? "pt-4" : "p-5")}>
        <p className="eyebrow">Recommended Activities</p>

        <Button
          variant={isUnknown || concept.state === "low" ? "gold" : "primary"}
          size="md"
          className="w-full justify-between"
          asChild
        >
          <Link href={quizHref}>
            <span className="inline-flex items-center gap-2">
              {isUnknown ? (
                <Sparkles className="size-4" aria-hidden />
              ) : (
                <Target className="size-4" aria-hidden />
              )}
              {isUnknown ? "Start diagnostic check" : "Launch targeted quiz"}
            </span>
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>

        <Button
          variant="secondary"
          size="md"
          className="w-full justify-between"
          asChild
        >
          <Link href={workspaceHref}>
            <span className="inline-flex items-center gap-2">
              <BookOpen className="size-4" aria-hidden />
              Study in Workspace
            </span>
            <ArrowRight className="size-4 text-fg-3" aria-hidden />
          </Link>
        </Button>

        <Link
          href={`/analytics?course=${encodeURIComponent(concept.courseId)}`}
          className="flex items-center justify-center gap-1.5 pt-1 text-xs font-medium text-fg-2 transition-colors hover:text-fg"
        >
          <LineChart className="size-3.5" aria-hidden />
          Open {concept.courseCode} analytics
        </Link>
      </div>
    </aside>
  );
}
