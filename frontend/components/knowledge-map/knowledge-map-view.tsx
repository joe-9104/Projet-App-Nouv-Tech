"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  ChevronRight,
  Route,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { MasteryBadge } from "@/components/analytics/mastery-badges";
import { ConceptInspector } from "@/components/knowledge-map/concept-inspector";
import {
  KnowledgeMapAtlas,
  type AtlasFocusTarget,
} from "@/components/knowledge-map/knowledge-map-atlas";
import { Enter } from "@/components/motion";
import { PreviewBanner } from "@/components/preview";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/surface";
import { TabList, Tabs } from "@/components/ui/tabs";
import { useLearnerModel } from "@/features/analytics/use-learner-model";
import { cn } from "@/lib/utils";
import type { MasteryState } from "@/types/learning";

const ALL_STATES: MasteryState[] = ["high", "developing", "low", "unknown"];

const STATE_CHIP_CONFIG: {
  state: MasteryState;
  label: string;
  dotClass: string;
  activeClass: string;
}[] = [
  {
    state: "high",
    label: "High",
    dotClass: "bg-mastery-high",
    activeClass: "border-[#cfe6de] bg-success-bg text-success",
  },
  {
    state: "developing",
    label: "Developing",
    dotClass: "bg-mastery-developing",
    activeClass: "border-[#f1dfb6] bg-warning-bg text-warning-ink",
  },
  {
    state: "low",
    label: "Low",
    dotClass: "bg-mastery-low",
    activeClass: "border-[#f0d3cf] bg-danger-bg text-danger-ink",
  },
  {
    state: "unknown",
    label: "Unknown",
    dotClass: "border border-dashed border-fg-3 bg-surface",
    activeClass: "border-line bg-surface-2 text-fg",
  },
];

export function KnowledgeMapView({
  initialCourseId,
  initialConceptId,
}: {
  initialCourseId?: string;
  initialConceptId?: string;
}) {
  const fullModel = useLearnerModel("all");

  const validInitialConcept = useMemo(() => {
    if (!initialConceptId) return null;
    return fullModel.conceptById.get(initialConceptId) ?? null;
  }, [fullModel.conceptById, initialConceptId]);

  const validInitialCourse = useMemo(() => {
    if (initialCourseId && fullModel.courses.some((c) => c.id === initialCourseId)) {
      if (validInitialConcept && validInitialConcept.courseId !== initialCourseId) {
        return "all";
      }
      return initialCourseId;
    }
    return "all";
  }, [fullModel.courses, initialCourseId, validInitialConcept]);

  const defaultSelectedId = useMemo(() => {
    if (validInitialConcept) return validInitialConcept.id;
    const priorityNode = fullModel.allConcepts.find(
      (c) => c.id === "conjugate-priors",
    );
    return priorityNode?.id ?? fullModel.allConcepts[0]?.id ?? null;
  }, [fullModel.allConcepts, validInitialConcept]);

  const [courseFilter, setCourseFilter] = useState<string>(validInitialCourse);
  const [visibleStates, setVisibleStates] = useState<Set<MasteryState>>(
    () => new Set(ALL_STATES),
  );
  const [selectedConceptId, setSelectedConceptId] = useState<string | null>(
    defaultSelectedId,
  );
  const [focusTarget, setFocusTarget] = useState<AtlasFocusTarget | null>(() =>
    validInitialConcept
      ? { conceptId: validInitialConcept.id, nonce: 1 }
      : null,
  );
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const courseModel = useLearnerModel(courseFilter);

  const courseTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of fullModel.allConcepts) {
      counts.set(c.courseId, (counts.get(c.courseId) ?? 0) + 1);
    }
    return [
      { value: "all", label: "All Courses", count: fullModel.allConcepts.length },
      ...fullModel.courses.map((course) => ({
        value: course.id,
        label: course.code,
        count: counts.get(course.id) ?? 0,
      })),
    ];
  }, [fullModel.allConcepts, fullModel.courses]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return fullModel.allConcepts
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.courseCode.toLowerCase().includes(q) ||
          c.courseTitle.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [fullModel.allConcepts, searchQuery]);

  const triggerFocus = useCallback((conceptId: string) => {
    setFocusTarget((prev) => ({ conceptId, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const handleSelectFromAtlas = useCallback((conceptId: string) => {
    setSelectedConceptId(conceptId);
    // On mobile/tablet (< 1024px), open the inspector dialog sheet
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  }, []);

  const handleSelectAndCenter = useCallback(
    (conceptId: string) => {
      const target = fullModel.conceptById.get(conceptId);
      if (!target) return;

      // Ensure the target concept isn't hidden by active course or state filters
      if (courseFilter !== "all" && target.courseId !== courseFilter) {
        setCourseFilter("all");
      }
      setVisibleStates((prev) => {
        if (prev.has(target.state)) return prev;
        const next = new Set(prev);
        next.add(target.state);
        return next;
      });

      setSelectedConceptId(conceptId);
      triggerFocus(conceptId);
    },
    [courseFilter, fullModel.conceptById, triggerFocus],
  );

  const toggleState = (state: MasteryState) => {
    setVisibleStates((prev) => {
      const next = new Set(prev);
      if (next.has(state)) {
        next.delete(state);
        // Never leave zero states active — restore all 4 if user toggles the last one off
        if (next.size === 0) return new Set(ALL_STATES);
      } else {
        next.add(state);
      }
      return next;
    });
  };

  const isFilteredByState = visibleStates.size < ALL_STATES.length;

  const selectedConcept = selectedConceptId
    ? (fullModel.conceptById.get(selectedConceptId) ?? null)
    : null;

  const visibleCount = useMemo(() => {
    return fullModel.allConcepts.filter((c) => {
      const courseOk = courseFilter === "all" || c.courseId === courseFilter;
      return courseOk && visibleStates.has(c.state);
    }).length;
  }, [fullModel.allConcepts, courseFilter, visibleStates]);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-6 sm:px-8 sm:py-8">
      {fullModel.isPreview && <PreviewBanner feature="analytics" />}

      <PageHeader
        eyebrow="Intelligence · Concept Topology"
        title="Knowledge Map"
        description="Explore prerequisite chains and cross-course conceptual bridges. Node fill encodes calibrated mastery; outer arcs independently encode observation confidence."
        actions={
          <>
            <Button variant="secondary" size="sm" asChild>
              <Link href="/analytics">
                <BarChart3 className="size-4" aria-hidden />
                Analytics
              </Link>
            </Button>
            <Button variant="gold" size="sm" asChild>
              <Link href="/study-plan">
                <Route className="size-4" aria-hidden />
                Study Plan
              </Link>
            </Button>
          </>
        }
      />

      <div data-tour="kmap-main" className="flex flex-col gap-6">
      {/* Filter & Search Toolbar */}
      <Enter
        delay={0.02}
        className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3.5 shadow-xs"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Course Constellation Pills */}
          <Tabs value={courseFilter} onValueChange={setCourseFilter}>
            <TabList
              variant="pill"
              value={courseFilter}
              items={courseTabs}
              aria-label="Filter knowledge map by course constellation"
            />
          </Tabs>

          {/* Search-to-focus Input */}
          <div ref={searchBoxRef} className="relative w-full lg:w-72">
            <Input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onBlur={(e) => {
                if (!searchBoxRef.current?.contains(e.relatedTarget as Node | null)) {
                  setSearchOpen(false);
                }
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && searchMatches.length > 0) {
                  e.preventDefault();
                  handleSelectAndCenter(searchMatches[0].id);
                  setSearchQuery("");
                  setSearchOpen(false);
                } else if (e.key === "Escape") {
                  setSearchOpen(false);
                }
              }}
              placeholder="Search concept to focus..."
              aria-label="Search concepts and focus on map"
              leading={<Search />}
              trailing={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSearchOpen(false);
                    }}
                    aria-label="Clear concept search"
                    className="mr-1 flex size-7 items-center justify-center rounded text-fg-3 hover:text-fg"
                  >
                    <X className="size-3.5" />
                  </button>
                ) : undefined
              }
              className="h-9 text-[13px]"
            />

            {searchOpen && searchQuery.trim().length > 0 && (
              <div
                role="listbox"
                aria-label="Matching concepts"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-lg border border-line bg-surface shadow-pop"
              >
                {searchMatches.length === 0 ? (
                  <p className="px-3.5 py-3 text-xs text-fg-2">
                    No concepts match &ldquo;{searchQuery}&rdquo;.
                  </p>
                ) : (
                  <ul className="max-h-64 divide-y divide-line-subtle overflow-y-auto py-1">
                    {searchMatches.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            handleSelectAndCenter(item.id);
                            setSearchQuery("");
                            setSearchOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition-colors hover:bg-canvas"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-fg">
                              {item.name}
                            </p>
                            <p className="font-mono text-[10.5px] text-fg-3">
                              {item.courseCode} ·{" "}
                              {item.state === "unknown"
                                ? "Unknown"
                                : `${item.accuracy}%`}
                            </p>
                          </div>
                          <MasteryBadge state={item.state} className="shrink-0" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Second Row: Mastery-state Filter Toggles + Live Count */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
          <div
            role="group"
            aria-label="Toggle mastery states on map"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-fg-3">
              <SlidersHorizontal className="size-3.5" aria-hidden />
              Mastery filter:
            </span>
            {STATE_CHIP_CONFIG.map((cfg) => {
              const active = visibleStates.has(cfg.state);
              const count = courseModel.distribution[cfg.state];
              return (
                <button
                  key={cfg.state}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleState(cfg.state)}
                  className={cn(
                    "inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-all",
                    active
                      ? cfg.activeClass
                      : "border-line bg-surface text-fg-3 opacity-60 hover:opacity-100",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("size-2 rounded-full", cfg.dotClass)}
                  />
                  <span>{cfg.label}</span>
                  <span className="font-mono text-[10.5px] tabular opacity-80">
                    {count}
                  </span>
                </button>
              );
            })}
            {isFilteredByState && (
              <button
                type="button"
                onClick={() => setVisibleStates(new Set(ALL_STATES))}
                className="ml-1 text-xs font-medium text-fg-2 underline decoration-line underline-offset-4 hover:text-fg hover:decoration-gold"
              >
                Show all
              </button>
            )}
          </div>

          <p className="font-mono text-[11px] text-fg-2 tabular">
            Highlighting <span className="font-semibold text-fg">{visibleCount}</span> of{" "}
            {fullModel.allConcepts.length} concepts · Drag to pan, scroll to zoom
          </p>
        </div>
      </Enter>

      {/* Main Split Workspace: SVG Atlas + Concept Exploration Inspector */}
      {fullModel.isLoading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="h-[440px] rounded-xl lg:col-span-8" />
          <Skeleton className="h-[440px] rounded-xl lg:col-span-4" />
        </div>
      ) : fullModel.isError ? (
        <ErrorState
          title="Could not load knowledge map"
          description="Verify you are signed in and the Django backend is reachable, then retry."
          onRetry={fullModel.refetch}
        />
      ) : fullModel.allConcepts.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
          <EmptyState
            icon={Search}
            title="No concepts observed yet"
            description="Complete a quiz generated from your course documents to start populating your real concept mastery map."
            action={
              <Button asChild variant="gold" size="sm">
                <Link href="/quizzes">Go to Quiz Center</Link>
              </Button>
            }
          />
        </div>
      ) : (
      <Enter
        delay={0.05}
        className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12"
      >
        <div className="lg:col-span-8">
          <KnowledgeMapAtlas
            concepts={fullModel.allConcepts}
            edges={fullModel.edges}
            regions={fullModel.regions}
            positions={fullModel.positions}
            viewBox={fullModel.viewBox}
            courseFilter={courseFilter}
            visibleStates={visibleStates}
            selectedConceptId={selectedConceptId}
            focusTarget={focusTarget}
            onSelectConcept={handleSelectFromAtlas}
          />

          {/* Compact Mobile Inspector Trigger Bar (< lg) */}
          {selectedConcept && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-xs lg:hidden">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-fg-3">
                    {selectedConcept.courseCode}
                  </span>
                  <MasteryBadge state={selectedConcept.state} />
                </div>
                <p className="mt-1 truncate text-sm font-semibold text-fg">
                  {selectedConcept.name}
                </p>
              </div>
              <Button
                variant="gold"
                size="sm"
                onClick={() => setMobileInspectorOpen(true)}
              >
                Inspect
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          )}
        </div>

        {/* Desktop Right-Side Concept Inspector */}
        <div className="hidden lg:sticky lg:top-6 lg:col-span-4 lg:block">
          <ConceptInspector
            concept={selectedConcept}
            conceptById={fullModel.conceptById}
            edges={fullModel.edges}
            onSelectConcept={handleSelectAndCenter}
            onFocusOnMap={triggerFocus}
          />
        </div>
      </Enter>
      )}

      {/* Mobile Inspector Dialog (< lg) */}
      <Dialog
        open={mobileInspectorOpen && Boolean(selectedConcept)}
        onOpenChange={setMobileInspectorOpen}
      >
        <DialogContent
          title={selectedConcept?.name ?? "Concept details"}
          description={
            selectedConcept
              ? `${selectedConcept.courseCode} · ${selectedConcept.courseTitle}`
              : undefined
          }
          className="max-h-[85vh] overflow-y-auto p-5 lg:hidden"
        >
          <div className="mt-2">
            <ConceptInspector
              compact
              concept={selectedConcept}
              conceptById={fullModel.conceptById}
              edges={fullModel.edges}
              onSelectConcept={(id) => {
                handleSelectAndCenter(id);
              }}
              onFocusOnMap={(id) => {
                triggerFocus(id);
                setMobileInspectorOpen(false);
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}
