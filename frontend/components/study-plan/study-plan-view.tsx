"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "motion/react";
import {
  CheckCircle2,
  Filter,
  Network,
  Plus,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Enter } from "@/components/motion";
import { PreviewBanner } from "@/components/preview";
import { CustomBlockForm } from "@/components/study-plan/custom-block-form";
import { StudyPlanItemCard } from "@/components/study-plan/study-plan-item-card";
import { StudyPlanSidebar } from "@/components/study-plan/study-plan-sidebar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { PageHeader, SectionHeader } from "@/components/ui/surface";
import { TabList, Tabs } from "@/components/ui/tabs";
import {
  useStudyPlan,
  type AddCustomBlockInput,
  type StudyPlanItem,
} from "@/features/recommendations/use-study-plan";
import { emitCompanionEvent } from "@/lib/companion/companion-events";
import { pluralize } from "@/lib/utils";

type StatusFilter = "upcoming" | "completed" | "all";
type PriorityFilter = "all" | StudyPlanItem["priority"];

export function StudyPlanView({
  initialCourseId,
}: {
  initialCourseId?: string;
}) {
  const plan = useStudyPlan();

  const validInitialCourse = useMemo(() => {
    if (!initialCourseId) return "all";
    return plan.courses.some((c) => c.id === initialCourseId)
      ? initialCourseId
      : "all";
  }, [initialCourseId, plan.courses]);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("upcoming");
  const [courseFilter, setCourseFilter] = useState<string>(validInitialCourse);
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [showCustomForm, setShowCustomForm] = useState(false);

  const filteredItems = useMemo(() => {
    return plan.items.filter((item) => {
      if (statusFilter === "upcoming" && item.completed) return false;
      if (statusFilter === "completed" && !item.completed) return false;
      if (courseFilter !== "all" && item.courseId !== courseFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter) {
        return false;
      }
      return true;
    });
  }, [plan.items, statusFilter, courseFilter, priorityFilter]);

  const summaryParts = useMemo(() => {
    const activeUpcoming = plan.items.filter((i) => !i.completed && !i.snoozed);
    const lowCount = activeUpcoming.filter(
      (i) => !i.isCustom && i.masteryState === "low",
    ).length;
    const unknownCount = activeUpcoming.filter(
      (i) => !i.isCustom && i.masteryState === "unknown",
    ).length;

    const targetFragments: string[] = [];
    if (lowCount > 0) targetFragments.push(`${lowCount} low-mastery`);
    if (unknownCount > 0) {
      targetFragments.push(
        `${unknownCount} uncalibrated ${unknownCount === 1 ? "concept" : "concepts"}`,
      );
    } else if (lowCount > 0) {
      targetFragments[0] = `${lowCount} low-mastery ${lowCount === 1 ? "concept" : "concepts"}`;
    }

    const base = `${pluralize(activeUpcoming.length, "priority activity", "priority activities")} · ~${plan.activeMinutes} min`;
    return targetFragments.length > 0
      ? `${base} · targets ${targetFragments.join(" & ")}`
      : base;
  }, [plan.activeMinutes, plan.items]);

  const statusTabs = useMemo(
    () => [
      { value: "upcoming", label: "Upcoming", count: plan.upcomingCount },
      { value: "completed", label: "Completed", count: plan.completedCount },
      { value: "all", label: "All", count: plan.items.length },
    ],
    [plan.completedCount, plan.items.length, plan.upcomingCount],
  );

  const hasActiveFilters =
    courseFilter !== "all" || priorityFilter !== "all";

  const handleToggleComplete = (id: string) => {
    const target = plan.items.find((i) => i.id === id);
    plan.toggleComplete(id);
    if (target) {
      if (!target.completed) {
        emitCompanionEvent({ type: "study.session.completed" });
      }
      toast.success(
        target.completed
          ? `Moved "${target.title}" back to upcoming`
          : `Marked "${target.title}" complete`,
        { description: "Saved locally on this device." },
      );
    }
  };

  const handleToggleSnooze = (id: string) => {
    const target = plan.items.find((i) => i.id === id);
    plan.toggleSnooze(id);
    if (target) {
      toast(
        target.snoozed
          ? `Restored "${target.title}" to active queue`
          : `Snoozed "${target.title}" until tomorrow`,
        { description: "Saved locally on this device." },
      );
    }
  };

  const handleAddCustom = (input: AddCustomBlockInput) => {
    plan.addCustomBlock(input);
    setStatusFilter("upcoming");
    toast.success(`Added "${input.title}" to your study path`, {
      description: "Saved on this device.",
    });
  };

  const handleRemoveCustom = (id: string) => {
    const target = plan.items.find((i) => i.id === id);
    plan.removeCustomBlock(id);
    if (target) {
      toast(`Removed "${target.title}"`);
    }
  };

  const handleResetLocal = () => {
    plan.resetLocalChanges();
    toast("Reset local study plan changes");
  };

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
      {plan.isPreview && <PreviewBanner feature="recommendations" />}

      <div data-tour="study-plan-header">
        <PageHeader
          eyebrow="Intelligence · Adaptive Study Engine"
          title="Personalized Study Plan"
          description={summaryParts}
          actions={
          <>
            {plan.hasLocalChanges && (
              <Button variant="ghost" size="sm" onClick={handleResetLocal}>
                <RotateCcw className="size-3.5" aria-hidden />
                Reset local changes
              </Button>
            )}
            <Button variant="secondary" size="sm" asChild>
              <Link href="/knowledge-map">
                <Network className="size-4" aria-hidden />
                Knowledge Map
              </Link>
            </Button>
            <Button
              variant="gold"
              size="sm"
              onClick={() => setShowCustomForm((open) => !open)}
              aria-expanded={showCustomForm}
            >
              <Plus className="size-4" aria-hidden />
              Add Study Block
            </Button>
          </>
        }
      />
      </div>

      {/* Filter Bar: Upcoming / Completed / All + Course + Priority */}
      <div data-tour="study-plan-main" className="flex flex-col gap-6">
      <Enter
        delay={0.02}
        className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3.5 shadow-xs md:flex-row md:items-center md:justify-between"
      >
        <Tabs
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as StatusFilter)}
        >
          <TabList
            variant="pill"
            value={statusFilter}
            items={statusTabs}
            aria-label="Filter study activities by completion status"
          />
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden items-center gap-1 text-xs font-medium text-fg-3 lg:inline-flex">
            <Filter className="size-3.5" aria-hidden />
            Filters:
          </span>

          <Select value={courseFilter} onValueChange={setCourseFilter}>
            <SelectTrigger
              aria-label="Filter study plan by course"
              className="h-9 w-[160px] text-[13px]"
            >
              <SelectValue placeholder="All courses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All courses</SelectItem>
              {plan.courses.map((course) => (
                <SelectItem key={course.id} value={course.id}>
                  {course.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={priorityFilter}
            onValueChange={(v) => setPriorityFilter(v as PriorityFilter)}
          >
            <SelectTrigger
              aria-label="Filter study plan by priority"
              className="h-9 w-[165px] text-[13px]"
            >
              <SelectValue placeholder="All priorities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              <SelectItem value="high">High priority</SelectItem>
              <SelectItem value="medium">Medium priority</SelectItem>
              <SelectItem value="diagnostic">Diagnostic</SelectItem>
              <SelectItem value="custom">Custom blocks</SelectItem>
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setCourseFilter("all");
                setPriorityFilter("all");
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </Enter>

      {plan.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      ) : plan.isError ? (
        <ErrorState
          title="Could not load personalized study plan"
          description="Verify you are signed in and the Django backend is reachable, then retry."
          onRetry={plan.refetch}
        />
      ) : (
      /* Main Two-Column Composition */
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left / Main: Priority Study Path */}
        <Enter delay={0.05} className="flex flex-col gap-4 lg:col-span-8">
          <SectionHeader
            eyebrow="Ordered by Epistemic Impact"
            title="Priority Study Path"
            description="Each recommendation explains the exact accuracy or observation gap driving its rank."
            action={
              !showCustomForm ? (
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => setShowCustomForm(true)}
                >
                  <Plus className="size-3.5" aria-hidden />
                  Custom block
                </Button>
              ) : undefined
            }
          />

          {/* Inline Add Custom Study Block Form */}
          {showCustomForm && (
            <CustomBlockForm
              courses={plan.courses}
              defaultCourseId={courseFilter === "all" ? undefined : courseFilter}
              onAdd={handleAddCustom}
              onClose={() => setShowCustomForm(false)}
            />
          )}

          {/* Numbered Vertical Rail */}
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface shadow-xs">
              <EmptyState
                icon={statusFilter === "upcoming" && !hasActiveFilters ? CheckCircle2 : Sparkles}
                title={
                  statusFilter === "upcoming" && !hasActiveFilters
                    ? "All scheduled activities complete"
                    : "No matching study activities"
                }
                description={
                  statusFilter === "upcoming" && !hasActiveFilters
                    ? "Great momentum. Review completed sessions or schedule a custom study block."
                    : "Try switching the status tab or clearing your course and priority filters."
                }
                action={
                  hasActiveFilters ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setCourseFilter("all");
                        setPriorityFilter("all");
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : (
                    <Button
                      variant="gold"
                      size="sm"
                      onClick={() => setShowCustomForm(true)}
                    >
                      <Plus className="size-4" aria-hidden />
                      Add Custom Study Block
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <ol aria-label="Priority study path" className="pt-1">
              <AnimatePresence mode="popLayout" initial={false}>
                {filteredItems.map((item, index) => (
                  <StudyPlanItemCard
                    key={item.id}
                    item={item}
                    stepNumber={index + 1}
                    isLast={index === filteredItems.length - 1}
                    onToggleComplete={handleToggleComplete}
                    onToggleSnooze={handleToggleSnooze}
                    onRemoveCustom={handleRemoveCustom}
                  />
                ))}
              </AnimatePresence>
            </ol>
          )}
        </Enter>

        {/* Right Column: Weekly Objectives, Gap → Target, Completed This Week */}
        <Enter delay={0.09} className="lg:col-span-4">
          <StudyPlanSidebar
            objectives={plan.objectives}
            gapTargets={plan.gapTargets}
            completedThisWeek={plan.completedThisWeek}
            onToggleObjective={plan.toggleObjective}
          />
        </Enter>
      </div>
      )}
    </div>
    </div>
  );
}
