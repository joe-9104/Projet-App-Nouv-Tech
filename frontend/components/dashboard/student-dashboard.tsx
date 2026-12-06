"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Award, BookOpen, Clock, FileText, Plus, Sparkles, TrendingUp, Upload } from "lucide-react";
import { displayName, useAuth } from "@/features/auth/auth-provider";
import { useDocuments } from "@/features/documents/use-documents";
import { useDocumentCourseTags } from "@/features/courses/local-course-tags";
import { useLearnerDataMode } from "@/features/analytics/use-data-mode";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Surface, SectionHeader } from "@/components/ui/surface";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Enter, Stagger, StaggerItem } from "@/components/motion";
import { LearnerModeSwitch, PreviewBadge } from "@/components/preview";
import { DocumentStatusBadge, ProcessingRail } from "@/components/documents/document-status";
import { UploadDocumentDialog } from "@/components/documents/upload-dialog";
import { DashboardGamificationStrip } from "@/components/gamification/dashboard-gamification-strip";
import {
  previewConcepts,
  previewCourses,
  previewRecommendations,
  previewWeeklyStudy,
} from "@/mocks/learning";
import { masteryState } from "@/lib/mastery";
import { cn, timeAgo } from "@/lib/utils";

const MILESTONES = [
  { id: "m1", title: "High mastery unlocked", detail: "Jacobian Chain Rule · 92% across 14 observations", tag: "CS 229" },
  { id: "m2", title: "7-day study streak", detail: "14.3h logged across 4 courses this week", tag: "Consistency" },
];

export function StudentDashboard() {
  const { user } = useAuth();
  const docsQuery = useDocuments();
  const { courseMap } = useDocumentCourseTags();
  const { isZeroHistory } = useLearnerDataMode();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const firstName = user?.first_name?.trim() || displayName(user).split(/\s+/)[0] || "Scholar";
  const realDocs = docsQuery.data?.results ?? [];
  const latestDoc = realDocs[0] ?? null;

  // Calibrated learner metrics from preview model (explicitly excluding Unknown < 3 obs!)
  const calibrated = previewConcepts.filter((c) => masteryState(c.accuracy, c.observations) !== "unknown");
  const avgMastery =
    calibrated.length > 0
      ? Math.round((calibrated.reduce((sum, c) => sum + (c.accuracy ?? 0), 0) / calibrated.length) * 10) / 10
      : 0;
  const highCount = previewConcepts.filter((c) => masteryState(c.accuracy, c.observations) === "high").length;
  const unknownCount = previewConcepts.filter((c) => masteryState(c.accuracy, c.observations) === "unknown").length;

  const totalWeeklyMins = previewWeeklyStudy.reduce((acc, d) => acc + d.minutes, 0);
  const weeklyHours = Math.floor(totalWeeklyMins / 60);
  const weeklyRemMins = totalWeeklyMins % 60;
  const maxDayMins = Math.max(...previewWeeklyStudy.map((d) => d.minutes), 1);

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      {/* 1. Personalized Welcome + Command Actions */}
      <Enter className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-1.5 flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-gold" />
            Academic Command Center
          </p>
          <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.025em] text-fg sm:text-[30px] sm:leading-9">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-fg-2">
            {docsQuery.isSuccess
              ? `${realDocs.length} uploaded ${realDocs.length === 1 ? "PDF" : "PDFs"} in your private library`
              : "Connecting to your document library"}{" "}
            · {previewCourses.length} courses &amp; {previewRecommendations.filter((r) => r.priority === "high").length} priority review target.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <LearnerModeSwitch />
          <Button variant="secondary" onClick={() => setUploadOpen(true)}>
            <Upload />
            Upload PDF
          </Button>
          <Button asChild variant="gold">
            <Link href={latestDoc ? `/workspace/${latestDoc.id}` : "/workspace/demo-cs229"}>
              <Sparkles />
              Open Study Workspace
            </Link>
          </Button>
        </div>
      </Enter>

      {/* 2. Architectural Learning Overview Ribbon (1 unified divided surface, NOT generic oversized cards) */}
      <Surface className="overflow-hidden">
        <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Uploaded Documents</span>
              <Badge tone="success">Live API</Badge>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              {docsQuery.isPending ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <span className="font-mono text-[26px] font-semibold leading-8 tracking-tight tabular text-fg">
                  {docsQuery.data?.count ?? 0}
                </span>
              )}
              <span className="text-xs text-fg-2">
                {realDocs.filter((d) => d.status === "ready").length} ready
              </span>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Calibrated Mastery</span>
              {!isZeroHistory && <PreviewBadge feature="analytics" />}
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-mono text-[26px] font-semibold leading-8 tracking-tight tabular text-fg">
                {isZeroHistory ? "—" : `${avgMastery.toFixed(1)}%`}
              </span>
              {isZeroHistory ? (
                <span className="text-xs text-fg-3">0 evaluations</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-success tabular">
                  <TrendingUp className="size-3.5" />
                  +3.0% / wk
                </span>
              )}
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Weekly Study Time</span>
              {!isZeroHistory && <PreviewBadge feature="analytics" />}
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-mono text-[26px] font-semibold leading-8 tracking-tight tabular text-fg">
                {isZeroHistory ? "0h 0m" : `${weeklyHours}h ${weeklyRemMins}m`}
              </span>
              <span className="font-mono text-xs text-fg-2 tabular">Goal 16h</span>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Concept Coverage</span>
              {!isZeroHistory && <PreviewBadge feature="analytics" />}
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-mono text-[26px] font-semibold leading-8 tracking-tight tabular text-fg">
                {isZeroHistory ? "0" : `${highCount} / ${previewConcepts.length}`}
              </span>
              <span className="text-xs text-fg-2 tabular">
                {isZeroHistory ? "No observations yet" : `${unknownCount} uncalibrated`}
              </span>
            </div>
          </div>
        </div>
      </Surface>

      {/* 2b. Compact Gamification, Companion & Streak Strip */}
      <DashboardGamificationStrip />

      {/* 3. Asymmetric Two-Column Command Grid */}
      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Left 8 cols: Continue Learning + Active Courses + Recent Documents */}
        <div className="space-y-8 lg:col-span-8">
          {/* Continue Learning Signature Golden Callout */}
          <section aria-labelledby="continue-heading">
            <SectionHeader
              eyebrow="Session Continuity"
              title={<span id="continue-heading">Continue learning</span>}
              action={
                <span className="font-mono text-xs text-fg-2">
                  {latestDoc ? `Updated ${timeAgo(latestDoc.updated_at)}` : "CS 229 · Page 12 of 28 (Demo)"}
                </span>
              }
            />

            <div className="mt-3 flex flex-col justify-between gap-4 rounded-xl border border-gold-line bg-gold-tint p-5 shadow-xs sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-start gap-3.5">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-gold-line bg-surface text-ink shadow-xs">
                  <FileText className="size-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-[15px] font-semibold text-fg">
                      {latestDoc ? latestDoc.original_filename : "Lecture 08: Backpropagation & Gradient Flow"}
                    </h3>
                    {latestDoc ? (
                      <DocumentStatusBadge status={latestDoc.status} />
                    ) : (
                      <PreviewBadge feature="aiChat" />
                    )}
                  </div>
                  <p className="mt-1 text-[13px] leading-5 text-fg-2">
                    {latestDoc
                      ? "Open in the split-screen AI Study Workspace to inspect pages, run semantic RAG search, and jump to cited sections."
                      : "Explore Athenia's split-screen workspace with page-cited explanations on Jacobian chain rule stability."}
                  </p>
                </div>
              </div>

              <Button asChild variant="primary" className="shrink-0">
                <Link href={latestDoc ? `/workspace/${latestDoc.id}` : "/workspace/demo-cs229"}>
                  Resume
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          </section>

          {/* Active Courses Architectural Matrix */}
          <section aria-labelledby="courses-heading" className="space-y-3">
            <SectionHeader
              title={
                <span id="courses-heading" className="inline-flex items-center gap-2">
                  Active courses
                  <PreviewBadge feature="courses" />
                </span>
              }
              description="Concept coverage and calibrated mastery across your current semester."
              action={
                <Link href="/courses" className="inline-flex items-center gap-1 text-xs font-medium text-fg-2 transition-colors hover:text-fg">
                  All courses
                  <ArrowRight className="size-3.5" />
                </Link>
              }
            />

            <Stagger className="grid gap-3 sm:grid-cols-2">
              {previewCourses.map((course) => {
                const mastery = course.mastery ?? 0;
                const barTone =
                  mastery >= 80 ? "bg-success" : mastery >= 65 ? "bg-gold" : "bg-danger";
                return (
                  <StaggerItem key={course.id}>
                    <Link
                      href={`/courses?course=${course.id}`}
                      className="group flex flex-col justify-between rounded-xl border border-line bg-surface p-4 transition-all duration-150 hover:border-graphite hover:shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-medium text-fg-2">{course.code}</span>
                        <span
                          className={cn(
                            "font-mono text-xs font-semibold tabular",
                            mastery >= 80 ? "text-success" : mastery >= 65 ? "text-fg" : "text-danger-ink",
                          )}
                        >
                          {course.mastery !== null ? `${course.mastery}%` : "—"}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-[15px] font-semibold text-fg transition-colors group-hover:text-ink">
                        {course.title}
                      </h3>

                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                        <div className={cn("h-full rounded-full transition-all duration-500", barTone)} style={{ width: `${mastery}%` }} />
                      </div>

                      <div className="mt-2.5 flex items-center justify-between text-xs text-fg-2 tabular">
                        <span>
                          {course.masteredConcepts}/{course.conceptCount} concepts mastered
                        </span>
                        <span className="text-fg-3 group-hover:text-fg">Explore →</span>
                      </div>
                    </Link>
                  </StaggerItem>
                );
              })}
            </Stagger>
          </section>

          {/* Recent Documents (LIVE Backend Integration) */}
          <section aria-labelledby="recent-docs-heading" className="space-y-3">
            <SectionHeader
              title={
                <span id="recent-docs-heading" className="inline-flex items-center gap-2">
                  Recent documents
                  <Badge tone="success">Live</Badge>
                </span>
              }
              description="Private PDFs uploaded to your Django account."
              action={
                <Link href="/documents" className="inline-flex items-center gap-1 text-xs font-medium text-fg-2 transition-colors hover:text-fg">
                  Document library
                  <ArrowRight className="size-3.5" />
                </Link>
              }
            />

            <Surface className="overflow-hidden">
              {docsQuery.isPending ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-11 w-full" />
                  ))}
                </div>
              ) : docsQuery.isError ? (
                <ErrorState
                  title="Couldn't load your documents"
                  description={docsQuery.error instanceof Error ? docsQuery.error.message : "Backend unreachable."}
                  onRetry={() => void docsQuery.refetch()}
                />
              ) : realDocs.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  compact
                  title="Your document library is empty"
                  description="Upload a course PDF to index equations, figures, and passages for grounded AI study."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button variant="gold" size="sm" onClick={() => setUploadOpen(true)}>
                        <Plus />
                        Upload first PDF
                      </Button>
                      <Button asChild variant="secondary" size="sm">
                        <Link href="/workspace/demo-cs229">Try interactive demo</Link>
                      </Button>
                    </div>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-line bg-canvas/60 text-xs text-fg-2">
                        <th className="px-4 py-2.5 font-medium">Document</th>
                        <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Course</th>
                        <th className="px-4 py-2.5 font-medium">Pipeline</th>
                        <th className="hidden px-4 py-2.5 font-medium md:table-cell">Added</th>
                        <th className="px-4 py-2.5 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {realDocs.slice(0, 5).map((doc) => {
                        const taggedCourse = previewCourses.find((c) => c.id === courseMap[doc.id]);
                        return (
                          <tr key={doc.id} className="transition-colors hover:bg-canvas/70">
                            <td className="max-w-[240px] px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <FileText className="size-4 shrink-0 text-fg-2" />
                                <span className="truncate font-medium text-fg">{doc.original_filename}</span>
                              </div>
                            </td>
                            <td className="hidden px-4 py-3 font-mono text-xs text-fg-2 sm:table-cell">
                              {taggedCourse ? taggedCourse.code : "—"}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <DocumentStatusBadge status={doc.status} />
                                <ProcessingRail status={doc.status} className="hidden xl:flex" />
                              </div>
                            </td>
                            <td className="hidden px-4 py-3 font-mono text-xs text-fg-2 md:table-cell">
                              {timeAgo(doc.created_at)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Link
                                href={`/workspace/${doc.id}`}
                                className="inline-flex items-center gap-1 font-medium text-fg underline decoration-line underline-offset-4 transition-colors hover:decoration-gold"
                              >
                                Study
                                <ArrowRight className="size-3.5" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Surface>
          </section>
        </div>

        {/* Right 4 cols: Weekly Activity + Recommended Next + Milestones */}
        <div className="space-y-6 lg:col-span-4">
          {/* Weekly Study Activity */}
          <Surface className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold text-fg">Weekly activity</h2>
                {!isZeroHistory && <PreviewBadge feature="analytics" />}
              </div>
              <span className="font-mono text-xs text-fg-2 tabular">
                {isZeroHistory
                  ? "0.0h total"
                  : hoveredDay !== null
                    ? `${previewWeeklyStudy[hoveredDay].day} · ${(previewWeeklyStudy[hoveredDay].minutes / 60).toFixed(1)}h`
                    : `${(totalWeeklyMins / 60).toFixed(1)}h total`}
              </span>
            </div>

            {isZeroHistory ? (
              <div className="mt-4 rounded-lg border border-dashed border-line bg-canvas/70 px-4 py-6 text-center text-xs text-fg-2">
                No study sessions recorded this week yet. Open a PDF or start a diagnostic quiz to begin tracking activity.
              </div>
            ) : (
            <div className="mt-5 grid h-28 grid-cols-7 items-end gap-2">
              {previewWeeklyStudy.map((d, i) => {
                const pct = Math.max(12, Math.round((d.minutes / maxDayMins) * 100));
                const isPeak = d.minutes === maxDayMins;
                const isToday = i === 5;
                return (
                  <button
                    key={d.day}
                    type="button"
                    onMouseEnter={() => setHoveredDay(i)}
                    onMouseLeave={() => setHoveredDay(null)}
                    onFocus={() => setHoveredDay(i)}
                    onBlur={() => setHoveredDay(null)}
                    aria-label={`${d.day}: ${d.minutes} minutes studied`}
                    className="group flex h-full flex-col items-center justify-end gap-1.5 outline-none"
                  >
                    <span
                      className={cn(
                        "w-full rounded-sm transition-all duration-200",
                        isPeak
                          ? "bg-gold group-hover:bg-champagne"
                          : isToday
                            ? "bg-ink"
                            : "bg-surface-2 group-hover:bg-[#d8d8d4]",
                      )}
                      style={{ height: `${pct}%` }}
                    />
                    <span className="font-mono text-[11px] text-fg-2">{d.day.slice(0, 1)}</span>
                  </button>
                );
              })}
            </div>
            )}
          </Surface>

          {/* Recommended Next Activities */}
          <Surface className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold text-fg">Recommended next</h2>
                {!isZeroHistory && <PreviewBadge feature="recommendations" />}
              </div>
              <Link href="/study-plan" className="text-xs font-medium text-fg-2 hover:text-fg">
                Full plan →
              </Link>
            </div>

            {isZeroHistory ? (
              <div className="mt-4 space-y-3 rounded-lg border border-dashed border-line bg-canvas/70 p-4 text-xs text-fg-2">
                <p>Personalized study recommendations unlock after your first completed evaluation.</p>
                <Button asChild variant="gold" size="xs">
                  <Link href="/quizzes">Take first diagnostic quiz</Link>
                </Button>
              </div>
            ) : (
            <div className="mt-4 divide-y divide-line-subtle">
              {previewRecommendations.slice(0, 3).map((rec) => {
                const course = previewCourses.find((c) => c.id === rec.courseId);
                const href =
                  rec.action === "workspace"
                    ? "/workspace/demo-cs229"
                    : `/quizzes?courseId=${rec.courseId}&conceptId=${rec.conceptId}`;
                return (
                  <div key={rec.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        tone={
                          rec.priority === "high"
                            ? "danger"
                            : rec.priority === "diagnostic"
                              ? "info"
                              : "warning"
                        }
                      >
                        {rec.priority === "high"
                          ? "High priority"
                          : rec.priority === "diagnostic"
                            ? "Diagnostic"
                            : "Medium"}
                      </Badge>
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-fg-2 tabular">
                        <Clock className="size-3" />
                        {rec.minutes} min
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-fg">{rec.title}</p>
                    <p className="mt-1 text-xs leading-5 text-fg-2">{rec.reason}</p>
                    <div className="mt-2.5 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-fg-3">{course?.code}</span>
                      <Link
                        href={href}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-fg hover:text-gold-ink"
                      >
                        {rec.action === "workspace" ? "Open in Workspace" : "Launch drill"}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </Surface>

          {/* Recent Milestones */}
          <Surface className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-fg">
                <Award className="size-4 text-champagne" />
                Recent milestones
              </h2>
              {!isZeroHistory && <PreviewBadge feature="gamification" />}
            </div>
            {isZeroHistory ? (
              <p className="mt-3 text-xs leading-5 text-fg-2">
                No badges or milestones unlocked yet. Complete your first quiz or study session to start earning XP and achievements.
              </p>
            ) : (
            <ul className="mt-3.5 space-y-3">
              {MILESTONES.map((m) => (
                <li key={m.id} className="rounded-lg border border-line-subtle bg-canvas/70 px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-fg">{m.title}</span>
                    <span className="font-mono text-[11px] text-gold-ink">{m.tag}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-fg-2">{m.detail}</p>
                </li>
              ))}
            </ul>
            )}
          </Surface>
        </div>
      </div>

      <UploadDocumentDialog open={uploadOpen} onOpenChange={setUploadOpen} />
    </div>
  );
}
