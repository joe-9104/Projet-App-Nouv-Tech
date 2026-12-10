"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Eye, Filter, ShieldAlert, XCircle } from "lucide-react";
import {
  analyticsApi,
  type BackendLearningObservation,
} from "@/features/analytics/analytics.api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { SectionHeader, Surface } from "@/components/ui/surface";
import { formatDate } from "@/lib/utils";

type StatusFilter = "all" | "usable" | "excluded";

function exclusionLabel(reason: string | null): string {
  if (reason === "invalid_observation") return "Invalid observation (rejected by C1 validation)";
  if (reason === "low_mapping_confidence") return "Excluded from C2 mastery: low concept mapping confidence (weight 0)";
  return "Excluded from mastery calculation";
}

function ObservationStatusBadge({ obs }: { obs: BackendLearningObservation }) {
  if (!obs.is_valid) {
    return (
      <Badge tone="danger">
        Invalid · Excluded
      </Badge>
    );
  }
  if (!obs.used_in_mastery || obs.mapping_confidence === "low") {
    return (
      <Badge tone="warning">
        Excluded · Low confidence
      </Badge>
    );
  }
  if (obs.mapping_confidence === "medium") {
    return (
      <Badge tone="info">
        Valid · Medium confidence (×0.5)
      </Badge>
    );
  }
  return (
    <Badge tone="success">
      Valid · High confidence (×1.0)
    </Badge>
  );
}

export function ObservationHistorySection({ initialConcept }: { initialConcept?: string }) {
  const [conceptFilter, setConceptFilter] = useState<string>(initialConcept || "all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const query = useQuery({
    queryKey: ["learning", "observations"],
    queryFn: () => analyticsApi.observations(),
    staleTime: 20_000,
    retry: false,
  });

  const observations = useMemo(() => query.data?.observations ?? [], [query.data]);

  const conceptOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const obs of observations) {
      map.set(obs.concept_code, obs.concept_name || obs.concept_code);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [observations]);

  const filtered = useMemo(() => {
    return observations.filter((obs) => {
      if (conceptFilter !== "all" && obs.concept_code !== conceptFilter) return false;
      if (statusFilter === "usable" && !obs.used_in_mastery) return false;
      if (statusFilter === "excluded" && obs.used_in_mastery) return false;
      return true;
    });
  }, [observations, conceptFilter, statusFilter]);

  const summary = useMemo(() => {
    const total = observations.length;
    const counted = observations.filter((o) => o.used_in_mastery).length;
    const excluded = total - counted;
    return { total, counted, excluded };
  }, [observations]);

  return (
    <section aria-label="Observation History" className="space-y-4">
      <SectionHeader
        eyebrow="LEARN-02 · Epistemic Evidence Log"
        title="Observation History"
        description="Inspect every learning observation recorded by System C, including confidence weights and why low-confidence or invalid observations are excluded from mastery."
        action={
          observations.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-fg-2">
              <span>{summary.total} total</span>
              <span>·</span>
              <span className="font-medium text-success">{summary.counted} counted</span>
              <span>·</span>
              <span className="font-medium text-warning-ink">{summary.excluded} excluded</span>
            </div>
          ) : undefined
        }
      />

      {query.isLoading ? (
        <Skeleton className="h-56 rounded-xl" />
      ) : query.isError ? (
        <ErrorState
          title="Could not load observation history"
          description="Verify you are signed in and retry."
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : observations.length === 0 ? (
        <Surface className="p-6">
          <EmptyState
            icon={Eye}
            title="No learning observations recorded yet"
            description="Submit a quiz to record concept-level learning observations in System C."
          />
        </Surface>
      ) : (
        <Surface className="p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-3">
                <Filter className="size-3.5" aria-hidden />
                Filter:
              </span>
              <Select value={conceptFilter} onValueChange={setConceptFilter}>
                <SelectTrigger className="h-8 w-[200px] text-xs" aria-label="Filter observations by concept">
                  <SelectValue placeholder="All concepts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All concepts</SelectItem>
                  {conceptOptions.map(([code, name]) => (
                    <SelectItem key={code} value={code}>
                      {name} ({code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
                <SelectTrigger className="h-8 w-[170px] text-xs" aria-label="Filter observations by usability">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="usable">Counted in mastery</SelectItem>
                  <SelectItem value="excluded">Excluded / Invalid</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {(conceptFilter !== "all" || statusFilter !== "all") && (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  setConceptFilter("all");
                  setStatusFilter("all");
                }}
              >
                Reset filters
              </Button>
            )}
          </div>

          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-fg-2">
              No observations match the selected filters.
            </p>
          ) : (
            <div className="divide-y divide-line-subtle">
              {filtered.map((obs) => (
                <div key={obs.id} className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {obs.is_correct ? (
                        <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
                      ) : (
                        <XCircle className="size-4 shrink-0 text-danger" aria-hidden />
                      )}
                      <span className="text-sm font-medium text-fg">
                        {obs.concept_name || obs.concept_code}
                      </span>
                      <span className="font-mono text-[11px] text-fg-3">{obs.concept_code}</span>
                      <ObservationStatusBadge obs={obs} />
                    </div>
                    <p className="line-clamp-2 text-xs text-fg-2">{obs.question_text}</p>
                    {!obs.used_in_mastery && (
                      <p className="inline-flex items-center gap-1.5 text-xs text-warning-ink">
                        <ShieldAlert className="size-3.5 shrink-0" aria-hidden />
                        {exclusionLabel(obs.exclusion_reason)}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3 text-xs text-fg-3 sm:flex-col sm:items-end sm:gap-1">
                    <span className="font-mono tabular text-fg-2">
                      {obs.points_obtained}/{obs.points_max} pts
                    </span>
                    <span>{formatDate(obs.completed_at)}</span>
                    <span className="truncate max-w-[180px]" title={obs.activity_title || obs.document_id}>
                      {obs.activity_title || obs.document_id || "Quiz"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}
    </section>
  );
}
