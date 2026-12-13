"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  ListChecks,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  quizMonitoringApi,
  type AdminQuizListItem,
} from "@/features/admin/quiz-monitoring.api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { PageHeader, Surface } from "@/components/ui/surface";
import { cn, formatDate, initials } from "@/lib/utils";

function statusTone(status: string) {
  if (status === "corrected") return "success" as const;
  if (status === "submitted" || status === "published") return "info" as const;
  if (status === "in_progress") return "warning" as const;
  return "neutral" as const;
}

function problemLabel(code: string): string {
  switch (code) {
    case "missing_concept_label":
      return "Missing B concept_label";
    case "unlinked":
      return "No C association";
    case "low_confidence":
      return "Low confidence";
    case "pending_proposal":
      return "Pending proposal";
    case "ambiguous_proposal":
      return "Ambiguous concept";
    case "invalid_observation":
      return "Invalid observation";
    default:
      return code;
  }
}

export function QuizMonitoringView() {
  const [search, setSearch] = useState("");
  const [courseKey, setCourseKey] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [ordering, setOrdering] = useState("-created_at");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["admin", "quiz-monitoring", search, courseKey, statusFilter, ordering, page, pageSize],
    queryFn: () =>
      quizMonitoringApi.list({
        search,
        course_key: courseKey,
        status: statusFilter,
        ordering,
        page,
        page_size: pageSize,
      }),
    staleTime: 15_000,
    retry: false,
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "quiz-monitoring", "detail", selectedQuizId],
    queryFn: () => quizMonitoringApi.detail(selectedQuizId!),
    enabled: Boolean(selectedQuizId),
    staleTime: 15_000,
    retry: false,
  });

  const totalCount = listQuery.data?.count ?? 0;
  const quizzes = useMemo(() => listQuery.data?.results ?? [], [listQuery.data]);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const detail = detailQuery.data ?? null;

  const pageStats = useMemo(() => {
    const corrected = quizzes.filter((q) => q.status === "corrected").length;
    const withIssues = quizzes.filter((q) => q.problem_count > 0).length;
    const scored = quizzes.filter((q) => q.score_percent !== null);
    const avgScore =
      scored.length > 0
        ? Math.round(scored.reduce((s, q) => s + (q.score_percent ?? 0), 0) / scored.length)
        : null;
    return { corrected, withIssues, avgScore };
  }, [quizzes]);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        eyebrow="Administration · B ↔ C Traceability"
        title="Quiz & Concept Resolution Monitoring"
        description="Inspect student quizzes, compare the exact concept_label sent by Module B with the Concept resolved by Module C, and spot pending or ambiguous mappings."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void listQuery.refetch()}
              disabled={listQuery.isFetching}
            >
              <RefreshCw
                className={cn("size-3.5", listQuery.isFetching && "animate-spin")}
                aria-hidden
              />
              Refresh
            </Button>
            <Button asChild variant="gold" size="sm">
              <Link href="/concepts/proposals">
                <ShieldCheck className="size-4" aria-hidden />
                Moderate Proposals
              </Link>
            </Button>
          </div>
        }
      />

      {/* 4 Real KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-fg-3">
            <span className="font-medium">Total Quizzes</span>
            <ListChecks className="size-4 text-gold-ink" aria-hidden />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular text-fg">
            {listQuery.isLoading ? "—" : totalCount}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">Matching current filter scope</p>
        </Surface>

        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-fg-3">
            <span className="font-medium">Corrected (Page)</span>
            <CheckCircle2 className="size-4 text-success" aria-hidden />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular text-fg">
            {listQuery.isLoading ? "—" : pageStats.corrected}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">Completed &amp; graded attempts</p>
        </Surface>

        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-fg-3">
            <span className="font-medium">Average Score (Page)</span>
            <Award className="size-4 text-gold-ink" aria-hidden />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular text-fg">
            {listQuery.isLoading
              ? "—"
              : pageStats.avgScore !== null
                ? `${pageStats.avgScore}%`
                : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">Across scored quizzes shown</p>
        </Surface>

        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-fg-3">
            <span className="font-medium">Mapping Issues (Page)</span>
            <AlertTriangle
              className={cn("size-4", pageStats.withIssues > 0 ? "text-warning" : "text-fg-3")}
              aria-hidden
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular text-fg">
            {listQuery.isLoading ? "—" : pageStats.withIssues}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">Quizzes with unresolved/low links</p>
        </Surface>
      </div>

      <Surface className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by student email/name or quiz title..."
                leading={<Search />}
                className="h-9 text-xs"
              />
            </div>
            <Input
              type="search"
              value={courseKey}
              onChange={(e) => {
                setCourseKey(e.target.value);
                setPage(1);
              }}
              placeholder="Filter course_key..."
              className="h-9 w-[170px] text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden items-center gap-1 text-xs font-medium text-fg-3 xl:inline-flex">
              <Filter className="size-3.5" aria-hidden />
              Filters:
            </span>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-[150px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="corrected">Corrected</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="in_progress">In progress</SelectItem>
                <SelectItem value="published">Published (no attempt)</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={ordering}
              onValueChange={(v) => {
                setOrdering(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-[160px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="-created_at">Newest first</SelectItem>
                <SelectItem value="created_at">Oldest first</SelectItem>
                <SelectItem value="title">Title (A → Z)</SelectItem>
                <SelectItem value="-title">Title (Z → A)</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={String(pageSize)}
              onValueChange={(v) => {
                setPageSize(Number(v));
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-[110px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10 / page</SelectItem>
                <SelectItem value="20">20 / page</SelectItem>
                <SelectItem value="50">50 / page</SelectItem>
                <SelectItem value="100">100 / page</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {listQuery.isLoading ? (
          <Skeleton className="h-56 rounded-xl" />
        ) : listQuery.isError ? (
          <ErrorState
            title="Could not load quiz monitoring data"
            description="Administrator permissions required."
            onRetry={() => {
              void listQuery.refetch();
            }}
          />
        ) : quizzes.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title="No quizzes found"
            description="No quiz activities match the current search or filters."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas/75 text-[11px] font-semibold uppercase tracking-wider text-fg-3">
                    <th className="px-3 py-2.5">Quiz</th>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Course</th>
                    <th className="px-3 py-2.5">Score</th>
                    <th className="px-3 py-2.5">Questions</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Dates</th>
                    <th className="px-3 py-2.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {quizzes.map((q: AdminQuizListItem) => (
                    <tr key={q.id} className="transition-colors hover:bg-canvas/55">
                      <td className="px-3 py-3 max-w-[230px]">
                        <p className="font-semibold text-fg text-[13px] truncate">{q.title}</p>
                        <p className="font-mono text-[10.5px] text-fg-3 truncate">{q.id}</p>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-[10px] font-semibold text-fg-2">
                            {initials(q.student.name || q.student.email)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-fg">{q.student.name}</p>
                            <p className="truncate text-[11px] text-fg-3">{q.student.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 max-w-[160px]">
                        <Badge tone="neutral" className="font-mono text-[11px] truncate max-w-[150px]">
                          {q.course_key}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono tabular">
                        {q.score_percent !== null ? (
                          <Badge tone={q.score_percent >= 75 ? "success" : q.score_percent >= 50 ? "warning" : "danger"}>
                            {q.score_percent}% ({q.score}/{q.max_score})
                          </Badge>
                        ) : (
                          <span className="text-fg-3">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono">{q.question_count}</span>
                          {q.problem_count > 0 && (
                            <Badge tone="warning" className="text-[10px]">
                              <AlertTriangle className="mr-1 size-3" />
                              {q.problem_count} issue{q.problem_count > 1 ? "s" : ""}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <Badge tone={statusTone(q.status)}>{q.status}</Badge>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[11px] text-fg-3">
                        <p>Created: {formatDate(q.created_at)}</p>
                        {q.submitted_at && <p>Submitted: {formatDate(q.submitted_at)}</p>}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-right">
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => setSelectedQuizId(q.id)}
                        >
                          <Eye className="size-3.5" />
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3 text-xs text-fg-2">
              <span>
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} of {totalCount}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="xs"
                  disabled={!listQuery.data?.previous || page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-3.5" />
                  Previous
                </Button>
                <span className="font-mono tabular">
                  Page {page} / {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="xs"
                  disabled={!listQuery.data?.next || page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Surface>

      {/* Quiz Detail Modal */}
      <Dialog
        open={Boolean(selectedQuizId)}
        onOpenChange={(open) => {
          if (!open) setSelectedQuizId(null);
        }}
      >
        <DialogContent
          title={detail?.title ?? "Quiz B ↔ C Traceability"}
          description={
            detail
              ? `Student: ${detail.student.email} · Course: ${detail.course_key} · Status: ${detail.status}`
              : undefined
          }
          className="max-h-[88vh] max-w-4xl overflow-y-auto p-6"
        >
          {detailQuery.isLoading ? (
            <Skeleton className="h-56 rounded-xl mt-3" />
          ) : detailQuery.isError ? (
            <ErrorState
              title="Could not load quiz detail"
              description="Retry loading this quiz."
              onRetry={() => {
                void detailQuery.refetch();
              }}
            />
          ) : detail ? (
            <div className="mt-4 space-y-4">
              {detail.questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-line bg-canvas/50 p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-fg-3">Q#{q.id} (pos {q.position})</span>
                      <Badge tone="neutral">{q.question_type}</Badge>
                      {q.latest_attempt_result && (
                        <Badge tone={q.latest_attempt_result.is_correct ? "success" : "danger"}>
                          {q.latest_attempt_result.is_correct ? (
                            <CheckCircle2 className="mr-1 size-3" />
                          ) : (
                            <XCircle className="mr-1 size-3" />
                          )}
                          {q.latest_attempt_result.is_correct ? "Student Correct" : "Student Incorrect"}
                        </Badge>
                      )}
                    </div>
                    <Badge
                      tone={
                        q.c_data.resolution_state === "associated"
                          ? "success"
                          : q.c_data.resolution_state === "ambiguous" || q.c_data.resolution_state === "pending_proposal"
                            ? "warning"
                            : "danger"
                      }
                    >
                      C state: {q.c_data.resolution_state}
                    </Badge>
                  </div>

                  <p className="text-sm font-medium text-fg">{q.text}</p>

                  {/* Correct choice(s) */}
                  <div className="flex flex-wrap gap-1.5">
                    {q.choices.map((c) => (
                      <Badge key={c.id} tone={c.is_correct ? "success" : "neutral"} className="text-[11px]">
                        {c.is_correct ? "✓ " : ""}
                        {c.text}
                      </Badge>
                    ))}
                  </div>

                  {/* Side-by-side B sent vs C resolved */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-line-subtle bg-surface p-3 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-3">
                        Sent by Module B
                      </p>
                      <p>
                        <span className="text-fg-3">concept_label: </span>
                        <span className="font-semibold text-fg">
                          {q.b_data.concept_label || "(empty)"}
                        </span>
                      </p>
                      <p>
                        <span className="text-fg-3">concept_id: </span>
                        <span className="font-mono text-fg-2">{q.b_data.concept_id ?? "—"}</span>
                      </p>
                    </div>

                    <div className="rounded-lg border border-line-subtle bg-surface p-3 space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-3">
                        Resolved by Module C
                      </p>
                      {q.c_data.associations.length > 0 ? (
                        q.c_data.associations.map((a) => (
                          <div key={a.id} className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-fg">{a.concept_name}</span>
                            <Badge tone="neutral" className="font-mono text-[10.5px]">
                              {a.concept_code}
                            </Badge>
                            <Badge tone={a.mapping_confidence === "high" ? "success" : a.mapping_confidence === "medium" ? "info" : "warning"}>
                              {a.mapping_confidence}
                            </Badge>
                            <Badge tone={a.source === "manual" ? "gold" : "neutral"}>{a.source}</Badge>
                          </div>
                        ))
                      ) : (
                        <p className="text-fg-3">No QuestionConcept association created.</p>
                      )}

                      {q.c_data.proposals.map((p) => (
                        <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-line-subtle">
                          <span>
                            Proposal #{p.id} ({p.reason_type}, {p.status})
                          </span>
                          {p.status === "pending" && (
                            <Button asChild variant="gold" size="xs">
                              <Link href="/concepts/proposals">
                                Moderate
                                <ArrowRight className="size-3" />
                              </Link>
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {q.problems.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {q.problems.map((prob) => (
                        <Badge key={prob} tone="warning">
                          <AlertTriangle className="mr-1 size-3" />
                          {problemLabel(prob)}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
