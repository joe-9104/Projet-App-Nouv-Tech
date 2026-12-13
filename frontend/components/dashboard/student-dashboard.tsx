"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, FileText, Sparkles, Timer, Upload } from "lucide-react";
import { displayName, useAuth } from "@/features/auth/auth-provider";
import { useDocuments } from "@/features/documents/use-documents";
import { useLearnerModel } from "@/features/analytics/use-learner-model";
import { useStudyPlan } from "@/features/recommendations/use-study-plan";
import { useEvaluationHistory } from "@/features/quizzes/use-evaluation-history";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Surface, SectionHeader } from "@/components/ui/surface";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Enter } from "@/components/motion";
import { DocumentStatusBadge, ProcessingRail } from "@/components/documents/document-status";
import { UploadDocumentDialog } from "@/components/documents/upload-dialog";
import { DashboardGamificationStrip } from "@/components/gamification/dashboard-gamification-strip";
import { timeAgo } from "@/lib/utils";

export function StudentDashboard() {
  const { user } = useAuth();
  const docsQuery = useDocuments();
  const learner = useLearnerModel("all");
  const plan = useStudyPlan();
  const history = useEvaluationHistory();
  const [uploadOpen, setUploadOpen] = useState(false);

  const firstName = user?.first_name?.trim() || displayName(user).split(/\s+/)[0] || "Student";
  const realDocs = docsQuery.data?.results ?? [];
  const latestDoc = realDocs[0] ?? null;
  const readyCount = realDocs.filter((d) => d.status === "ready").length;
  const topRecommendations = plan.items.filter((i) => !i.completed).slice(0, 3);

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
              ? `${realDocs.length} uploaded ${realDocs.length === 1 ? "PDF" : "PDFs"} (${readyCount} ready)`
              : "Connecting to your document library"}{" "}
            · {history.summary.totalEvaluations} completed{" "}
            {history.summary.totalEvaluations === 1 ? "evaluation" : "evaluations"}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild variant="secondary" data-testid="dashboard-enter-focus">
            <Link href="/focus">
              <Timer className="text-gold-ink" />
              Enter Focus Mode
            </Link>
          </Button>
          <Button variant="secondary" onClick={() => setUploadOpen(true)}>
            <Upload />
            Upload PDF
          </Button>
          <Button asChild variant="gold">
            <Link href={latestDoc ? `/workspace/${latestDoc.id}` : "/workspace"}>
              <Sparkles />
              Open Study Workspace
            </Link>
          </Button>
        </div>
      </Enter>

      {/* 2. Live Learning Overview Ribbon */}
      <Surface className="overflow-hidden">
        <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Uploaded Documents</span>
              <Badge tone="success">Live</Badge>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              {docsQuery.isPending ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <span className="font-mono text-[26px] font-semibold leading-8 tracking-tight tabular text-fg">
                  {docsQuery.data?.count ?? 0}
                </span>
              )}
              <span className="text-xs text-fg-2">{readyCount} ready</span>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Calibrated Mastery</span>
              <Badge tone="success">Live</Badge>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              {learner.isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <span className="font-mono text-[26px] font-semibold leading-8 tracking-tight tabular text-fg">
                  {learner.calibratedAverage !== null ? `${learner.calibratedAverage}%` : "—"}
                </span>
              )}
              <span className="text-xs text-fg-3">
                {learner.totalObservations} {learner.totalObservations === 1 ? "observation" : "observations"}
              </span>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Completed Quizzes</span>
              <Badge tone="success">Live</Badge>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              {history.isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <span className="font-mono text-[26px] font-semibold leading-8 tracking-tight tabular text-fg">
                  {history.summary.totalEvaluations}
                </span>
              )}
              <span className="font-mono text-xs text-fg-2 tabular">
                {history.summary.averageScore !== null ? `Avg ${history.summary.averageScore}%` : "No attempts yet"}
              </span>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-fg-2">Tracked Concepts</span>
              <Badge tone="success">Live</Badge>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              {learner.isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <span className="font-mono text-[26px] font-semibold leading-8 tracking-tight tabular text-fg">
                  {learner.distribution.high} / {learner.distribution.total}
                </span>
              )}
              <span className="text-xs text-fg-2 tabular">
                {learner.distribution.total === 0
                  ? "No concepts yet"
                  : `${learner.distribution.unknown} uncalibrated`}
              </span>
            </div>
          </div>
        </div>
      </Surface>

      {/* 3. Gamification Strip (Zero-state honest baseline) */}
      <DashboardGamificationStrip />

      {/* 4. Main Two-Column Grid */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {/* Continue Learning */}
          <Surface className="p-6">
            <SectionHeader
              eyebrow="Continue learning"
              title={latestDoc ? latestDoc.original_filename : "Start your first study session"}
              description={
                latestDoc
                  ? `Uploaded ${timeAgo(latestDoc.created_at)} · Jump back into your PDF reader and source-grounded AI tutor.`
                  : "Upload a lecture PDF to read, highlight, search passages, and ask grounded questions."
              }
              action={
                latestDoc ? (
                  <Button asChild variant="gold" size="sm">
                    <Link href={`/workspace/${latestDoc.id}`}>
                      Open workspace
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                ) : (
                  <Button variant="gold" size="sm" onClick={() => setUploadOpen(true)}>
                    <Upload />
                    Upload PDF
                  </Button>
                )
              }
            />
            {latestDoc && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line-subtle bg-canvas px-4 py-3">
                <DocumentStatusBadge status={latestDoc.status} />
                <ProcessingRail status={latestDoc.status} />
              </div>
            )}
          </Surface>

          {/* Recent Documents Table */}
          <Surface className="p-6">
            <SectionHeader
              title="Recent documents"
              description="Your private uploaded PDFs from Django System A."
              action={
                <Button asChild variant="secondary" size="xs">
                  <Link href="/documents">
                    View all
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              }
            />

            <div className="mt-4">
              {docsQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                </div>
              ) : docsQuery.isError ? (
                <ErrorState
                  title="Could not load documents"
                  description="Ensure the Django backend is running and retry."
                  onRetry={() => docsQuery.refetch()}
                />
              ) : realDocs.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No documents uploaded yet"
                  description="Upload a course PDF to unlock semantic RAG search and grounded AI tutoring."
                  action={
                    <Button variant="primary" size="sm" onClick={() => setUploadOpen(true)}>
                      <Upload />
                      Upload first PDF
                    </Button>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-line text-xs text-fg-3">
                        <th className="pb-2.5 font-medium">Document</th>
                        <th className="pb-2.5 font-medium">Status</th>
                        <th className="pb-2.5 font-medium">Uploaded</th>
                        <th className="pb-2.5 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {realDocs.slice(0, 5).map((doc) => (
                        <tr key={doc.id} className="group">
                          <td className="py-3 pr-3 font-medium text-fg">
                            <span className="line-clamp-1">{doc.original_filename}</span>
                          </td>
                          <td className="py-3 pr-3">
                            <DocumentStatusBadge status={doc.status} />
                          </td>
                          <td className="py-3 pr-3 text-xs text-fg-3 whitespace-nowrap">
                            {timeAgo(doc.created_at)}
                          </td>
                          <td className="py-3 text-right">
                            <Button asChild variant="ghost" size="xs">
                              <Link href={`/workspace/${doc.id}`}>
                                Study
                                <ArrowRight className="size-3" />
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Surface>
        </div>

        {/* Right Column: Live Recommendations from System C */}
        <div className="space-y-6">
          <Surface className="p-6">
            <SectionHeader
              title="Recommended next"
              description="Prioritized by System C based on your real learning evidence."
              action={
                <Button asChild variant="secondary" size="xs">
                  <Link href="/study-plan">
                    Study plan
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              }
            />

            <div className="mt-4 space-y-3">
              {plan.isLoading ? (
                <>
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </>
              ) : topRecommendations.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No recommendations yet"
                  description="Complete a diagnostic quiz or upload course material to receive personalized next steps."
                  action={
                    <Button asChild variant="gold" size="sm">
                      <Link href="/quizzes">
                        <Sparkles />
                        Start a quiz
                      </Link>
                    </Button>
                  }
                />
              ) : (
                topRecommendations.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-line-subtle bg-canvas/70 p-3.5 transition-colors hover:border-line"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={item.priority === "high" ? "danger" : item.priority === "diagnostic" ? "gold" : "neutral"}>
                        {item.priority}
                      </Badge>
                      <span className="font-mono text-[11px] text-fg-3">{item.minutes} min</span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-fg">{item.title}</p>
                    <p className="mt-1 text-xs leading-5 text-fg-2">{item.reason}</p>
                    <div className="mt-3">
                      <Button asChild variant="secondary" size="xs">
                        <Link href={item.action === "workspace" ? "/workspace" : "/quizzes"}>
                          Start activity
                          <ArrowRight className="size-3" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Surface>
        </div>
      </div>

      <UploadDocumentDialog open={uploadOpen} onOpenChange={setUploadOpen} />
    </div>
  );
}
