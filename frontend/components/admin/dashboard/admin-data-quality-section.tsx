"use client";

import Link from "next/link";
import { Activity, ArrowRight, Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { SectionHeader, Surface } from "@/components/ui/surface";
import type {
  BackendQuestionConcept,
  RejectedObservationItem,
} from "@/features/concepts/concepts.api";

export interface AdminDataQualitySectionProps {
  mappings: BackendQuestionConcept[] | undefined;
  mappingsLoading: boolean;
  mappingsError: boolean;
  onRetryMappings: () => void;

  rejected: RejectedObservationItem[] | undefined;
  rejectedLoading: boolean;
  rejectedError: boolean;
  onRetryRejected: () => void;
}

export function AdminDataQualitySection({
  mappings,
  mappingsLoading,
  mappingsError,
  onRetryMappings,
  rejected,
  rejectedLoading,
  rejectedError,
  onRetryRejected,
}: AdminDataQualitySectionProps) {
  const totalMappings = mappings?.length ?? 0;
  const llmCount = (mappings ?? []).filter((m) => m.source === "llm").length;
  const manualCount = (mappings ?? []).filter((m) => m.source === "manual").length;
  const highConf = (mappings ?? []).filter((m) => m.mapping_confidence === "high").length;
  const medConf = (mappings ?? []).filter((m) => m.mapping_confidence === "medium").length;
  const lowConf = (mappings ?? []).filter((m) => m.mapping_confidence === "low").length;

  const totalRejected = rejected?.length ?? 0;
  const invalidCount = (rejected ?? []).filter((r) => !r.is_valid).length;
  const lowConfRejected = (rejected ?? []).filter((r) => r.mapping_confidence === "low").length;

  return (
    <section aria-label="Data Quality and Learning Signals" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Question-Concept Links Breakdown */}
      <Surface className="flex flex-col justify-between p-5 sm:p-6">
        <div>
          <SectionHeader
            eyebrow="Pedagogical Mappings"
            title="Question-Concept Links"
            description="Auditable links connecting System B quiz questions to System C concepts."
            action={
              <Button asChild variant="secondary" size="xs">
                <Link href="/concepts/associations">
                  Inspect Links
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </Button>
            }
          />

          <div className="mt-5">
            {mappingsLoading ? (
              <Skeleton className="h-28 w-full rounded-lg" />
            ) : mappingsError ? (
              <ErrorState
                className="py-6"
                title="Could not load question-concept links"
                description="Retry fetching /api/learning/question-concepts/."
                onRetry={onRetryMappings}
              />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-canvas/50">
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-fg-3">Total Links</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular text-fg">
                      {totalMappings.toLocaleString()}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-fg-3">LLM Mapped</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular text-gold-ink">
                      {llmCount.toLocaleString()}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-fg-3">Manual</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular text-fg">
                      {manualCount.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line-subtle bg-surface px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-fg-2">
                    <Link2 className="size-3.5 text-fg-3" aria-hidden />
                    Confidence distribution
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    <Badge tone="success">High: {highConf}</Badge>
                    <Badge tone="warning">Medium: {medConf}</Badge>
                    <Badge tone="danger">Low: {lowConf}</Badge>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Surface>

      {/* Rejected / Excluded Signals Breakdown */}
      <Surface className="flex flex-col justify-between p-5 sm:p-6">
        <div>
          <SectionHeader
            eyebrow="Signal Hygiene"
            title="Rejected / Excluded Signals"
            description="Observations withheld from student mastery estimates due to invalid or low-confidence mappings."
            action={
              <Button asChild variant="secondary" size="xs">
                <Link href="/admin/learning/observation-monitoring">
                  Monitor Signals
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </Button>
            }
          />

          <div className="mt-5">
            {rejectedLoading ? (
              <Skeleton className="h-28 w-full rounded-lg" />
            ) : rejectedError ? (
              <ErrorState
                className="py-6"
                title="Could not load signal monitoring"
                description="Retry fetching /api/learning/admin/rejected-observations/."
                onRetry={onRetryRejected}
              />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-canvas/50">
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-fg-3">Total Excluded</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular text-fg">
                      {totalRejected.toLocaleString()}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-fg-3">Invalid Signals</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular text-danger-ink">
                      {invalidCount.toLocaleString()}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-fg-3">Low Confidence</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular text-warning-ink">
                      {lowConfRejected.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-line-subtle bg-surface px-3.5 py-2.5 text-xs text-fg-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Activity className="size-3.5 text-fg-3" aria-hidden />
                    {totalRejected === 0
                      ? "All recorded learning signals passed validation."
                      : "Excluded signals never distort student mastery percentages."}
                  </span>
                  <Badge tone={totalRejected === 0 ? "success" : "warning"}>
                    {totalRejected === 0 ? "Healthy" : "Needs review"}
                  </Badge>
                </div>
              </div>
            )}
          </div>
        </div>
      </Surface>
    </section>
  );
}
