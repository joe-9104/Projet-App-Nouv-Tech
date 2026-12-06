"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, Network, Search, X } from "lucide-react";
import { ConfidenceMeter, MasteryBadge } from "@/components/analytics/mastery-badges";
import type { EnrichedConcept } from "@/features/analytics/use-learner-model";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { cn, formatDate } from "@/lib/utils";
import type { ConfidenceLevel, MasteryState } from "@/types/learning";

type SortColumn = "concept" | "course" | "accuracy" | "observations" | "confidence";
type SortDirection = "asc" | "desc";

const CONFIDENCE_RANK: Record<ConfidenceLevel, number> = {
  insufficient: 0,
  low: 1,
  moderate: 2,
  high: 3,
};

const STATE_FILTER_PILLS: { value: MasteryState | "all"; label: string }[] = [
  { value: "all", label: "All States" },
  { value: "high", label: "High" },
  { value: "developing", label: "Developing" },
  { value: "low", label: "Low" },
  { value: "unknown", label: "Unknown" },
];

function SortIcon({
  col,
  sortCol,
  sortDir,
}: {
  col: SortColumn;
  sortCol: SortColumn;
  sortDir: SortDirection;
}) {
  if (sortCol !== col) return <ArrowUpDown className="size-3 text-fg-3" aria-hidden />;
  return sortDir === "asc" ? (
    <ArrowUp className="size-3 text-gold-ink" aria-hidden />
  ) : (
    <ArrowDown className="size-3 text-gold-ink" aria-hidden />
  );
}

export function ConceptBreakdownTable({
  concepts,
  stateFilter,
  onStateFilterChange,
}: {
  concepts: EnrichedConcept[];
  stateFilter: MasteryState | "all";
  onStateFilterChange: (state: MasteryState | "all") => void;
}) {
  const [query, setQuery] = useState("");
  const [sortCol, setSortCol] = useState<SortColumn>("accuracy");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir(col === "concept" || col === "course" ? "asc" : "desc");
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = concepts.filter((c) => {
      if (stateFilter !== "all" && c.state !== stateFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.courseCode.toLowerCase().includes(q) ||
        c.courseTitle.toLowerCase().includes(q)
      );
    });

    const mult = sortDir === "asc" ? 1 : -1;

    return [...filtered].sort((a, b) => {
      switch (sortCol) {
        case "concept":
          return mult * a.name.localeCompare(b.name);
        case "course":
          return (
            mult * a.courseCode.localeCompare(b.courseCode) ||
            a.name.localeCompare(b.name)
          );
        case "accuracy": {
          // CRITICAL: Unknown concepts have null accuracy (not 0%).
          // Keep uncalibrated concepts at the bottom regardless of asc/desc sort!
          const aNull = a.accuracy === null;
          const bNull = b.accuracy === null;
          if (aNull && bNull) return b.observations - a.observations;
          if (aNull) return 1;
          if (bNull) return -1;
          return mult * ((a.accuracy ?? 0) - (b.accuracy ?? 0));
        }
        case "observations":
          return mult * (a.observations - b.observations);
        case "confidence":
          return (
            mult * (CONFIDENCE_RANK[a.confidence] - CONFIDENCE_RANK[b.confidence]) ||
            mult * (a.observations - b.observations)
          );
      }
    });
  }, [concepts, query, sortCol, sortDir, stateFilter]);

  const ariaSortFor = (col: SortColumn): "none" | "ascending" | "descending" => {
    if (sortCol !== col) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  };

  return (
    <section
      aria-label="Concept-level mastery and confidence breakdown"
      className="rounded-xl border border-line bg-surface shadow-xs overflow-hidden"
    >
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 border-b border-line-subtle p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="eyebrow mb-1">Granular Learner Model</p>
          <h2 className="text-[15px] font-semibold leading-6 text-fg">
            Concept-Level Breakdown
          </h2>
          <p className="mt-0.5 text-[13px] text-fg-2">
            Demonstrated accuracy (Mastery) reported independently from observation count (Confidence).
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {/* Mastery State Filter Pills */}
          <div
            role="group"
            aria-label="Filter table by mastery state"
            className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-lg bg-surface-2 p-1"
          >
            {STATE_FILTER_PILLS.map((pill) => {
              const active = stateFilter === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => onStateFilterChange(pill.value)}
                  aria-pressed={active}
                  className={cn(
                    "h-7 shrink-0 rounded-md px-2.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-surface text-fg shadow-xs"
                      : "text-fg-2 hover:text-fg",
                  )}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter concepts..."
            aria-label="Search concepts in breakdown table"
            leading={<Search />}
            trailing={
              query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="mr-1 flex size-7 items-center justify-center rounded text-fg-3 hover:text-fg"
                >
                  <X className="size-3.5" />
                </button>
              ) : undefined
            }
            wrapperClassName="w-full sm:w-56"
            className="h-9 text-[13px]"
          />
        </div>
      </div>

      {filteredAndSorted.length === 0 ? (
        <EmptyState
          compact
          icon={Search}
          title="No matching concepts"
          description="Try clearing your search query or switching the mastery state filter."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery("");
                onStateFilterChange("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-canvas/70 text-xs font-medium text-fg-2">
                <th scope="col" aria-sort={ariaSortFor("concept")} className="py-3 pl-5 pr-3">
                  <button
                    type="button"
                    onClick={() => handleSort("concept")}
                    className="inline-flex items-center gap-1.5 font-medium text-fg-2 hover:text-fg"
                  >
                    Concept
                    <SortIcon col="concept" sortCol={sortCol} sortDir={sortDir} />
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSortFor("course")} className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("course")}
                    className="inline-flex items-center gap-1.5 font-medium text-fg-2 hover:text-fg"
                  >
                    Course
                    <SortIcon col="course" sortCol={sortCol} sortDir={sortDir} />
                  </button>
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  Mastery Tier
                </th>
                <th scope="col" aria-sort={ariaSortFor("accuracy")} className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("accuracy")}
                    className="inline-flex items-center gap-1.5 font-medium text-fg-2 hover:text-fg"
                  >
                    Accuracy
                    <SortIcon col="accuracy" sortCol={sortCol} sortDir={sortDir} />
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSortFor("observations")} className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("observations")}
                    className="inline-flex items-center gap-1.5 font-medium text-fg-2 hover:text-fg"
                  >
                    Observations
                    <SortIcon col="observations" sortCol={sortCol} sortDir={sortDir} />
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSortFor("confidence")} className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort("confidence")}
                    className="inline-flex items-center gap-1.5 font-medium text-fg-2 hover:text-fg"
                  >
                    Confidence
                    <SortIcon col="confidence" sortCol={sortCol} sortDir={sortDir} />
                  </button>
                </th>
                <th scope="col" className="py-3 pl-3 pr-5 text-right font-medium">
                  Action
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-line-subtle text-[13px]">
              {filteredAndSorted.map((c) => {
                const isUnknown = c.state === "unknown";
                return (
                  <tr
                    key={c.id}
                    className="group transition-colors hover:bg-canvas/60"
                  >
                    <td className="py-3.5 pl-5 pr-3">
                      <Link
                        href={`/knowledge-map?concept=${encodeURIComponent(c.id)}`}
                        className="font-medium text-fg hover:text-gold-ink hover:underline"
                      >
                        {c.name}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-fg-3">
                        {c.lastPracticed
                          ? `Last practiced ${formatDate(c.lastPracticed)}`
                          : "No practice recorded yet"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3 py-3.5 font-mono text-xs text-fg-2">
                      {c.courseCode}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3.5">
                      <MasteryBadge state={c.state} />
                    </td>

                    <td className="whitespace-nowrap px-3 py-3.5">
                      {isUnknown || c.accuracy === null ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-fg-3">—</span>
                          <span className="text-[11px] text-fg-3">
                            Insufficient data
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 font-mono text-xs font-semibold text-fg tabular">
                            {c.accuracy}%
                          </span>
                          <div
                            className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-surface-2 sm:block"
                            aria-hidden
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${c.accuracy}%`,
                                backgroundColor:
                                  c.state === "high"
                                    ? "var(--color-mastery-high)"
                                    : c.state === "developing"
                                      ? "var(--color-mastery-developing)"
                                      : "var(--color-mastery-low)",
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3.5 font-mono text-xs text-fg-2 tabular">
                      {c.observations} obs
                    </td>

                    <td className="whitespace-nowrap px-3 py-3.5">
                      <ConfidenceMeter level={c.confidence} />
                    </td>

                    <td className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/knowledge-map?concept=${encodeURIComponent(c.id)}`}
                          title="Inspect concept in Knowledge Map"
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-surface px-2 text-xs font-medium text-fg-2 transition-colors hover:bg-canvas hover:text-fg"
                        >
                          <Network className="size-3" aria-hidden />
                          Map
                        </Link>
                        <Link
                          href={
                            isUnknown
                              ? `/quizzes?courseId=${encodeURIComponent(c.courseId)}&conceptId=${encodeURIComponent(c.id)}&mode=diagnostic`
                              : `/quizzes?courseId=${encodeURIComponent(c.courseId)}&conceptId=${encodeURIComponent(c.id)}`
                          }
                          className="inline-flex h-7 items-center rounded-md bg-surface-2 px-2.5 text-xs font-medium text-fg transition-colors hover:bg-gold hover:text-ink"
                        >
                          {isUnknown ? "Calibrate" : "Quiz"}
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
