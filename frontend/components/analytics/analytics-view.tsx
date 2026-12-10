"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { BrainCircuit, Network, Route, Sparkles } from "lucide-react";
import { ConceptBreakdownTable } from "@/components/analytics/concept-breakdown-table";
import { KnowledgeDistributionStrip } from "@/components/analytics/knowledge-distribution-strip";
import { MasteryEvidenceMatrix } from "@/components/analytics/mastery-evidence-matrix";
import { ObservationHistorySection } from "@/components/analytics/observation-history-section";
import { StrongWeakLists } from "@/components/analytics/strong-weak-lists";
import { StudyActivitySection } from "@/components/analytics/study-activity-section";
import { Enter } from "@/components/motion";
import { LearnerModeSwitch, PreviewBanner } from "@/components/preview";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { PageHeader, Surface } from "@/components/ui/surface";
import { TabList, Tabs } from "@/components/ui/tabs";
import { useLearnerModel } from "@/features/analytics/use-learner-model";
import { useLearnerDataMode } from "@/features/analytics/use-data-mode";
import { MIN_OBSERVATIONS } from "@/lib/mastery";
import type { MasteryState } from "@/types/learning";

const MasteryTrajectoryChart = dynamic(
  () => import("@/components/analytics/mastery-trajectory-chart"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[370px] flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-xs">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-[240px] w-full" />
      </div>
    ),
  },
);

export function AnalyticsView({ initialCourseId }: { initialCourseId?: string }) {
  const { isZeroHistory } = useLearnerDataMode();
  const baseModel = useLearnerModel("all");
  const validInitial = useMemo(() => {
    if (!initialCourseId) return "all";
    return baseModel.courses.some((c) => c.id === initialCourseId)
      ? initialCourseId
      : "all";
  }, [baseModel.courses, initialCourseId]);

  const [courseFilter, setCourseFilter] = useState<string>(validInitial);
  const [stateFilter, setStateFilter] = useState<MasteryState | "all">("all");

  const model = useLearnerModel(courseFilter);
  const showEmpty = isZeroHistory || (!model.isLoading && !model.isError && model.allConcepts.length === 0);

  const courseTabs = useMemo(() => {
    const countsByCourse = new Map<string, number>();
    for (const c of model.allConcepts) {
      countsByCourse.set(c.courseId, (countsByCourse.get(c.courseId) ?? 0) + 1);
    }
    return [
      { value: "all", label: "All Courses", count: model.allConcepts.length },
      ...model.courses.map((course) => ({
        value: course.id,
        label: course.code,
        count: countsByCourse.get(course.id) ?? 0,
      })),
    ];
  }, [model.allConcepts, model.courses]);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
      {model.isPreview && !isZeroHistory && <PreviewBanner feature="analytics" />}

      <div data-tour="analytics-header">
        <PageHeader
          eyebrow="Intelligence · Epistemic Learner Model"
          title="Learning Analytics"
          description={`Mastery measures demonstrated accuracy on calibrated concepts (≥ ${MIN_OBSERVATIONS} observation); Confidence reflects evidence depth and recency. Unknown concepts are never counted as 0%.`}
          actions={
          <>
            <LearnerModeSwitch />
            <Button variant="secondary" size="sm" asChild>
              <Link href="/study-plan">
                <Route className="size-4" aria-hidden />
                Study Plan
              </Link>
            </Button>
            <Button variant="gold" size="sm" asChild>
              <Link href="/knowledge-map">
                <Network className="size-4" aria-hidden />
                Knowledge Map
              </Link>
            </Button>
          </>
        }
      />
      </div>

      <div data-tour="analytics-main" className="flex flex-col gap-6">
      {model.isLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : model.isError ? (
        <ErrorState
          title="Could not load learning analytics"
          description="Verify you are signed in and the Django backend is reachable, then retry."
          onRetry={model.refetch}
        />
      ) : showEmpty ? (
        <Surface className="px-6 py-14 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl border border-gold-line bg-gold-tint text-ink">
            <BrainCircuit className="size-6" />
          </div>
          <h2 className="text-lg font-semibold text-fg">No learning observations recorded yet</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-fg-2">
            Athenia never fabricates mastery percentages or confidence scores. Complete your first diagnostic quiz or study a course PDF to start calibrating your learner model.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild variant="gold">
              <Link href="/quizzes">
                <Sparkles />
                Take first diagnostic quiz
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/documents?upload=1">Upload course PDF</Link>
            </Button>
          </div>
        </Surface>
      ) : (
      <>

      {/* Course Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={courseFilter} onValueChange={setCourseFilter}>
          <TabList
            variant="pill"
            value={courseFilter}
            items={courseTabs}
            aria-label="Filter analytics by course"
          />
        </Tabs>

        {courseFilter !== "all" && (
          <p className="text-xs text-fg-2">
            Showing{" "}
            <span className="font-medium text-fg">
              {model.courses.find((c) => c.id === courseFilter)?.title}
            </span>
          </p>
        )}
      </div>

      {/* 4-State Knowledge Distribution Strip */}
      <Enter delay={0.02}>
        <KnowledgeDistributionStrip
          distribution={model.distribution}
          calibratedAverage={model.calibratedAverage}
          totalObservations={model.totalObservations}
          activeStateFilter={stateFilter}
          onSelectState={setStateFilter}
        />
      </Enter>

      {/* Longitudinal Trajectory + Accuracy vs. Evidence Quadrant */}
      <Enter delay={0.06} className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <MasteryTrajectoryChart history={model.history} />
        </div>
        <div className="xl:col-span-6">
          <MasteryEvidenceMatrix concepts={model.concepts} />
        </div>
      </Enter>

      {/* Strong vs. Priority Weak Ruled Lists */}
      <Enter delay={0.1}>
        <StrongWeakLists
          strongConcepts={model.strongConcepts}
          weakConcepts={model.weakConcepts}
        />
      </Enter>

      {/* Concept-Level Breakdown Table */}
      <Enter delay={0.13}>
        <ConceptBreakdownTable
          concepts={model.concepts}
          stateFilter={stateFilter}
          onStateFilterChange={setStateFilter}
        />
      </Enter>

      {/* Daily Study Hours Rhythm + Recent Learning Activity */}
      <Enter delay={0.16}>
        <StudyActivitySection
          weeklyStudy={model.weeklyStudy}
          weeklyTargetHours={model.weeklyTargetHours}
          activity={model.activity}
        />
      </Enter>
      </>
      )}
      {/* Detailed LEARN-02 Observation History */}
      {!model.isLoading && !model.isError && (
        <Enter delay={0.18}>
          <ObservationHistorySection />
        </Enter>
      )}
      </div>
    </div>
  );
}
