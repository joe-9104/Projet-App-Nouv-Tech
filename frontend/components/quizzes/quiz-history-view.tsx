"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { analyticsApi, type BackendLearningObservation } from "@/features/analytics/analytics.api";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  FileJson,
  FileText,
  FilterX,
  FlaskConical,
  History,
  ListChecks,
  Play,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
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
import { EmptyState } from "@/components/ui/states";
import { PageHeader, Surface } from "@/components/ui/surface";
import { TabList, Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { LearnerModeSwitch, PreviewBadge, PreviewBanner } from "@/components/preview";
import { QuizQuestionReview } from "@/components/quizzes/quiz-question-review";
import {
  useEvaluationHistory,
  type EvaluationHistoryRecord,
} from "@/features/quizzes/use-evaluation-history";
import { formatDurationHuman } from "@/features/quizzes/quiz-store";
import { cn, formatDate, timeAgo } from "@/lib/utils";

type DateRangeFilter = "all" | "7d" | "30d";
type SortOption = "newest" | "highest" | "lowest";

const PAGE_SIZE = 5;

function scoreTone(score: number): NonNullable<BadgeProps["tone"]> {
  if (score >= 80) return "success";
  if (score >= 60) return "warning";
  return "danger";
}

function scoreTextClass(score: number): string {
  if (score >= 80) return "text-success";
  if (score >= 60) return "text-warning-ink";
  return "text-danger-ink";
}

// ─────────────────────── Detailed Correction Dialog ───────────────────────

function AttemptCorrectionDialog({
  record,
  open,
  onOpenChange,
}: {
  record: EvaluationHistoryRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [breakdownTab, setBreakdownTab] = useState<"review" | "table">("review");
  const [payloadOpen, setPayloadOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const payloadJson = useMemo(
    () => (record ? JSON.stringify(record.payload, null, 2) : ""),
    [record],
  );

  if (!record) return null;

  const incorrectCount = Math.max(0, record.totalQuestions - record.correctCount);
  const hasFullAttempt = Boolean(record.attempt && record.attempt.quiz.questions.length > 0);
  const activeBreakdown = hasFullAttempt ? breakdownTab : "table";

  async function handleCopyJson() {
    try {
      await navigator.clipboard.writeText(payloadJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={record.title}
        description={`${record.courseCode} · ${record.documentTitle} · ${formatDate(record.completedAt)} (${timeAgo(record.completedAt)})`}
        className="flex max-h-[90vh] max-w-4xl flex-col overflow-hidden p-6"
      >
        {/* Badges strip beneath Radix Dialog Title/Description */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-b border-line pb-4">
          <Badge tone="dark">{record.courseCode}</Badge>
          <Badge tone="gold">{record.activityType}</Badge>
          <Badge tone="success">Completed</Badge>
          {record.source === "preview_sample" ? (
            <PreviewBadge feature="evaluationHistory" />
          ) : (
            <Badge tone="info">Local session</Badge>
          )}
          <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-fg-3">
            <FileText className="size-3.5" aria-hidden />
            <span className="max-w-[240px] truncate">{record.documentTitle}</span>
          </span>
        </div>

        {/* Scrollable Dialog Body */}
        <div className="-mx-6 min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Score & Timing Strip */}
          <div className="grid grid-cols-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-3.5">
              <p className="eyebrow">Final Score</p>
              <p
                className={cn(
                  "mt-1 font-mono text-2xl font-semibold tabular",
                  scoreTextClass(record.score),
                )}
              >
                {record.score}
                <span className="text-sm font-normal text-fg-3"> / 100</span>
              </p>
            </div>
            <div className="p-3.5">
              <p className="eyebrow">Correct / Incorrect</p>
              <div className="mt-1.5 flex items-center gap-2.5 font-mono text-sm font-semibold tabular">
                <span className="inline-flex items-center gap-1 text-success">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  {record.correctCount}
                </span>
                <span className="text-fg-3">/</span>
                <span className="inline-flex items-center gap-1 text-danger-ink">
                  <XCircle className="size-3.5" aria-hidden />
                  {incorrectCount}
                </span>
              </div>
            </div>
            <div className="p-3.5">
              <p className="eyebrow">Points Obtained</p>
              <p className="mt-1 font-mono text-xl font-semibold text-fg tabular">
                {record.pointsObtained}
                <span className="text-sm font-normal text-fg-3"> / {record.pointsMax} pts</span>
              </p>
            </div>
            <div className="p-3.5">
              <p className="eyebrow">Elapsed Time</p>
              <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-lg font-semibold text-fg tabular">
                <Clock className="size-4 text-fg-3" aria-hidden />
                {formatDurationHuman(record.elapsedSeconds)}
              </p>
            </div>
          </div>

          {/* Evaluated Concepts */}
          <div className="space-y-2">
            <p className="eyebrow">Evaluated Concepts ({record.conceptsEvaluated.length})</p>
            <div className="flex flex-wrap gap-1.5">
              {record.conceptsEvaluated.map((concept) => (
                <Badge key={concept} tone="neutral">
                  {concept}
                </Badge>
              ))}
            </div>
          </div>

          {/* Per-Question Breakdown Selector */}
          <div className="space-y-4">
            {hasFullAttempt && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Tabs
                  value={activeBreakdown}
                  onValueChange={(v) => setBreakdownTab(v as "review" | "table")}
                >
                  <TabList
                    aria-label="Correction display mode"
                    variant="pill"
                    value={activeBreakdown}
                    items={[
                      { value: "review", label: "Interactive Question Review" },
                      {
                        value: "table",
                        label: "Answer-by-Answer Table",
                        count: record.answerDetails.length,
                      },
                    ]}
                  />
                </Tabs>
              </div>
            )}

            {activeBreakdown === "review" && record.attempt ? (
              <QuizQuestionReview attempt={record.attempt} />
            ) : (
              <div className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-line bg-canvas/80 text-[11px] font-semibold uppercase tracking-wider text-fg-3">
                        <th className="px-3.5 py-2.5">Question ID</th>
                        <th className="px-3.5 py-2.5">Concept ID</th>
                        <th className="px-3.5 py-2.5">Your Answer vs. Expected</th>
                        <th className="px-3.5 py-2.5">Result</th>
                        <th className="px-3.5 py-2.5 text-right">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {record.answerDetails.map((row) => (
                        <tr key={row.questionId} className="align-top hover:bg-canvas/45">
                          <td className="px-3.5 py-3 font-mono text-xs font-medium text-fg">
                            {row.questionId}
                          </td>
                          <td className="px-3.5 py-3">
                            <span className="font-mono text-[11px] text-fg-2">
                              {row.conceptId}
                            </span>
                            <p className="mt-0.5 text-xs text-fg-3">{row.conceptName}</p>
                          </td>
                          <td className="max-w-md px-3.5 py-3 space-y-1.5">
                            <p className="font-medium leading-5 text-fg">{row.prompt}</p>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                              <span
                                className={cn(
                                  "font-medium",
                                  row.isCorrect ? "text-success" : "text-danger-ink",
                                )}
                              >
                                Yours:{" "}
                                <span className="font-mono">
                                  {row.studentAnswerId ?? "—"}
                                </span>
                                {row.studentAnswerText ? ` (${row.studentAnswerText})` : " (Unanswered)"}
                              </span>
                              {!row.isCorrect && (
                                <span className="font-medium text-success">
                                  Expected:{" "}
                                  <span className="font-mono">{row.expectedAnswerId}</span> (
                                  {row.expectedAnswerText})
                                </span>
                              )}
                            </div>
                            <p className="text-xs leading-5 text-fg-2">{row.explanation}</p>
                          </td>
                          <td className="px-3.5 py-3">
                            <Badge tone={row.isCorrect ? "success" : "danger"}>
                              {row.isCorrect ? "true" : "false"}
                            </Badge>
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono text-xs font-semibold tabular">
                            {row.pointsObtained} / {row.pointsMax}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Collapsible Page-19 System B -> C JSON Contract Viewer */}
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <button
                type="button"
                aria-expanded={payloadOpen}
                onClick={() => setPayloadOpen((v) => !v)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/60 rounded-md"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-gold-line bg-gold-tint text-gold-ink">
                  <FileJson className="size-3.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-fg">
                      System B → C JSON Contract (Page 19)
                    </span>
                    {record.payloadValid && (
                      <Badge tone="success" className="gap-1">
                        <ShieldCheck className="size-3" aria-hidden />
                        Zod validated
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-fg-2">
                    Official QCM submission payload emitted to update learner mastery, history, and XP.
                  </p>
                </div>
                <ChevronDown
                  className={cn(
                    "ml-auto size-4 shrink-0 text-fg-3 transition-transform duration-200",
                    payloadOpen && "rotate-180 text-fg",
                  )}
                  aria-hidden
                />
              </button>

              {payloadOpen && (
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={handleCopyJson}
                  aria-label="Copy System B to C JSON payload"
                >
                  {copied ? (
                    <>
                      <Check className="size-3.5 text-success" aria-hidden />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" aria-hidden />
                      Copy JSON
                    </>
                  )}
                </Button>
              )}
            </div>

            {payloadOpen && (
              <div className="border-t border-line bg-ink px-4 py-3.5 text-[#f4f4f1]">
                <pre className="max-h-80 overflow-auto font-mono text-xs leading-5 tabular">
                  <code>{payloadJson}</code>
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Dialog Footer */}
        <div className="-mx-6 -mb-6 flex flex-wrap items-center justify-between gap-2 border-t border-line bg-canvas/70 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {record.attemptId && record.source === "local_session" && (
              <Button asChild variant="secondary" size="sm">
                <Link href={`/quizzes/results?attemptId=${encodeURIComponent(record.attemptId)}`}>
                  <BarChart3 className="size-3.5" aria-hidden />
                  Open full results report
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost" size="sm">
              <Link href={`/quizzes?course=${encodeURIComponent(record.courseId)}`}>
                <BookOpen className="size-3.5" aria-hidden />
                Practice {record.courseCode} again
              </Link>
            </Button>
          </div>

          <Button variant="primary" size="sm" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────── Main Evaluation History View ───────────────────────

export function QuizHistoryView() {
  const { records, summary, isZeroHistory } = useEvaluationHistory();

  const obsQuery = useQuery({
    queryKey: ["learning", "observations"],
    queryFn: () => analyticsApi.observations(),
    staleTime: 20_000,
    retry: false,
  });

  const obsByAttempt = useMemo(() => {
    const map = new Map<string, BackendLearningObservation[]>();
    for (const obs of obsQuery.data?.observations ?? []) {
      const list = map.get(obs.attempt_id) ?? [];
      list.push(obs);
      map.set(obs.attempt_id, list);
    }
    return map;
  }, [obsQuery.data]);

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);
  const [selectedRecord, setSelectedRecord] = useState<EvaluationHistoryRecord | null>(null);

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of records) {
      map.set(r.courseId, r.courseCode);
    }
    return Array.from(map.entries()).map(([id, code]) => ({ id, code }));
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();
    const maxAgeMs =
      dateFilter === "7d"
        ? 7 * 86_400_000
        : dateFilter === "30d"
          ? 30 * 86_400_000
          : null;

    const list = records.filter((rec) => {
      if (courseFilter !== "all" && rec.courseId !== courseFilter) return false;

      if (maxAgeMs !== null) {
        const ts = new Date(rec.completedAt).getTime();
        if (Number.isNaN(ts) || nowMs - ts > maxAgeMs) return false;
      }

      if (q) {
        const haystack = [
          rec.title,
          rec.courseCode,
          rec.documentTitle,
          ...rec.conceptsEvaluated,
          ...rec.payload.answers.map((a) => a.concept_id),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "highest") {
        return b.score - a.score || new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
      }
      if (sortBy === "lowest") {
        return a.score - b.score || new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
      }
      return new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
    });
  }, [records, search, courseFilter, dateFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageRows = filteredRecords.slice(pageStart, pageStart + PAGE_SIZE);

  const hasActiveFilters =
    search.trim().length > 0 || courseFilter !== "all" || dateFilter !== "all" || sortBy !== "newest";

  function resetFilters() {
    setSearch("");
    setCourseFilter("all");
    setDateFilter("all");
    setSortBy("newest");
    setPage(1);
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        eyebrow="Assessments & Mastery Evidence"
        title="Evaluation History"
        description="Inspect completed QCM attempts, review grounded question corrections, and audit each Page-19 System B → C scoring payload."
        actions={
          <>
            <LearnerModeSwitch />
            <Button asChild variant="secondary" size="sm">
              <Link href="/quizzes/results">
                <BarChart3 className="size-4" aria-hidden />
                Latest Results
              </Link>
            </Button>
            <Button asChild variant="gold" size="sm">
              <Link href="/quizzes">
                <Play className="size-3.5 fill-current" aria-hidden />
                New Quiz
              </Link>
            </Button>
          </>
        }
      />

      <PreviewBanner feature="evaluationHistory" />

      {/* Summary KPI Ribbon — single ruled editorial strip */}
      <Surface className="grid grid-cols-2 divide-y divide-line overflow-hidden lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="px-5 py-4">
          <p className="eyebrow">Completed Evaluations</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-fg tabular">
            {summary.totalEvaluations}
          </p>
          <p className="mt-0.5 text-xs text-fg-3">
            {summary.totalEvaluations === 0
              ? "No submissions recorded"
              : "Graded QCM attempts"}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="eyebrow">Average Score</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-fg tabular">
            {summary.averageScore !== null ? (
              <>
                {summary.averageScore}
                <span className="text-sm font-normal text-fg-3"> / 100</span>
              </>
            ) : (
              "—"
            )}
          </p>
          <p className="mt-0.5 text-xs text-fg-3">
            {summary.averageScore !== null
              ? "Mean normalized QCM score"
              : "Awaiting first evaluation"}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="eyebrow">Questions Answered</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-fg tabular">
            {summary.totalQuestionsAnswered}
          </p>
          <p className="mt-0.5 text-xs text-fg-3">
            {summary.totalQuestionsAnswered === 0
              ? "0 graded observations"
              : "Recorded across attempts"}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="eyebrow">Distinct Concepts</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-fg tabular">
            {summary.distinctConceptsCount}
          </p>
          <p className="mt-0.5 text-xs text-fg-3">
            {summary.distinctConceptsCount === 0
              ? "Profile uncalibrated"
              : "Concepts with QCM evidence"}
          </p>
        </div>
      </Surface>

      {/* Filter & Sort Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by quiz title, document, or concept…"
            aria-label="Search evaluation history"
            leading={<Search aria-hidden />}
            trailing={
              search ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="mr-1 flex size-7 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              ) : undefined
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
          <div className="w-full lg:w-40">
            <Select
              value={courseFilter}
              onValueChange={(v) => {
                setCourseFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by course" className="h-10 text-[13px]">
                <SelectValue placeholder="All courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All courses</SelectItem>
                {courseOptions.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full lg:w-36">
            <Select
              value={dateFilter}
              onValueChange={(v) => {
                setDateFilter(v as DateRangeFilter);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by date range" className="h-10 text-[13px]">
                <SelectValue placeholder="All time" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All time</SelectItem>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-full lg:w-40">
            <Select
              value={sortBy}
              onValueChange={(v) => {
                setSortBy(v as SortOption);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Sort evaluations" className="h-10 text-[13px]">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="highest">Highest score</SelectItem>
                <SelectItem value="lowest">Lowest score</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters} className="shrink-0">
              <FilterX className="size-3.5" aria-hidden />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Table / Empty States */}
      {records.length === 0 ? (
        <Surface>
          <EmptyState
            icon={History}
            title="No evaluations completed yet"
            description={
              isZeroHistory
                ? "Zero-history mode is active. Your evaluation log stays empty until you finish a real diagnostic or practice quiz in this session."
                : "Complete a quiz to record your first graded attempt and inspect concept-level corrections."
            }
            action={
              <Button asChild variant="gold" size="sm">
                <Link href="/quizzes">
                  <ListChecks className="size-4" aria-hidden />
                  Start your first diagnostic quiz
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </Button>
            }
          />
        </Surface>
      ) : filteredRecords.length === 0 ? (
        <Surface>
          <EmptyState
            icon={FilterX}
            title="No evaluations match your filters"
            description="Try widening the date range, clearing the course filter, or searching for a different concept."
            action={
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Reset filters
              </Button>
            }
          />
        </Surface>
      ) : (
        <Surface className="overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-canvas/75 text-[11px] font-semibold uppercase tracking-wider text-fg-3">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Quiz</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Questions</th>
                  <th className="px-4 py-3">Concepts Evaluated</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Correction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-[13px]">
                {pageRows.map((rec) => (
                  <tr
                    key={rec.id}
                    className="transition-colors hover:bg-canvas/55"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <Tooltip content={formatDate(rec.completedAt)}>
                        <div className="font-mono text-xs text-fg tabular">
                          {formatDate(rec.completedAt)}
                        </div>
                      </Tooltip>
                      <div className="mt-0.5 text-[11px] text-fg-3">
                        {timeAgo(rec.completedAt)}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      <Badge tone="dark">{rec.courseCode}</Badge>
                    </td>

                    <td className="max-w-[200px] px-4 py-3.5">
                      <span
                        title={rec.documentTitle}
                        className="line-clamp-2 text-xs leading-5 text-fg-2"
                      >
                        {rec.documentTitle}
                      </span>
                    </td>

                    <td className="max-w-[230px] px-4 py-3.5">
                      <p className="font-semibold leading-5 text-fg">{rec.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge tone="gold">{rec.activityType}</Badge>
                        {rec.source === "preview_sample" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-gold-line bg-gold-tint/70 px-1.5 py-0.5 text-[10px] font-medium text-gold-ink">
                            <FlaskConical className="size-2.5" aria-hidden />
                            Preview
                          </span>
                        ) : (
                          <Badge tone="info">Server</Badge>
                        )}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      <Badge
                        tone={scoreTone(rec.score)}
                        className="font-mono text-xs font-semibold tabular"
                      >
                        {rec.score} / 100
                      </Badge>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-fg-2 tabular">
                      {rec.correctCount} / {rec.totalQuestions}
                    </td>

                    <td className="max-w-[220px] px-4 py-3.5">
                      {(() => {
                        const attemptObs = rec.attemptId ? (obsByAttempt.get(rec.attemptId) ?? []) : [];
                        const displayConcepts =
                          rec.conceptsEvaluated.length > 0
                            ? rec.conceptsEvaluated
                            : Array.from(new Set(attemptObs.map((o) => o.concept_name || o.concept_code)));
                        return (
                          <div className="flex flex-wrap gap-1">
                            {displayConcepts.slice(0, 2).map((concept) => (
                              <Badge key={concept} tone="neutral" className="max-w-[140px] truncate">
                                {concept}
                              </Badge>
                            ))}
                            {displayConcepts.length > 2 && (
                              <Tooltip content={displayConcepts.slice(2).join(", ")}>
                                <Badge tone="neutral" className="font-mono tabular">
                                  +{displayConcepts.length - 2}
                                </Badge>
                              </Tooltip>
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      {(() => {
                        const attemptObs = rec.attemptId ? (obsByAttempt.get(rec.attemptId) ?? []) : [];
                        const usableCount = attemptObs.filter((o) => o.used_in_mastery).length;
                        return (
                          <div className="flex flex-col items-start gap-1">
                            <Badge tone="success">Graded (B)</Badge>
                            {!obsQuery.isLoading && !obsQuery.isError && (
                              attemptObs.length === 0 ? (
                                <Badge tone="neutral">C: not recorded</Badge>
                              ) : usableCount > 0 ? (
                                <Badge tone="info">C: {usableCount} usable</Badge>
                              ) : (
                                <Badge tone="warning">C: {attemptObs.length} excluded</Badge>
                              )
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => setSelectedRecord(rec)}
                      >
                        <Eye className="size-3.5" aria-hidden />
                        View correction
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked List (zero horizontal overflow at 390px) */}
          <div className="divide-y divide-line md:hidden">
            {pageRows.map((rec) => (
              <div key={rec.id} className="space-y-3 px-4 py-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="dark">{rec.courseCode}</Badge>
                      <Badge tone="gold">{rec.activityType}</Badge>
                      <Badge tone="success">Completed</Badge>
                      {rec.source === "preview_sample" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-gold-line bg-gold-tint/70 px-1.5 py-0.5 text-[10px] font-medium text-gold-ink">
                          <FlaskConical className="size-2.5" aria-hidden />
                          Preview
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold leading-5 text-fg">
                      {rec.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-fg-2">{rec.documentTitle}</p>
                  </div>
                  <Badge
                    tone={scoreTone(rec.score)}
                    className="shrink-0 font-mono text-xs font-semibold tabular"
                  >
                    {rec.score}/100
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1">
                  {rec.conceptsEvaluated.slice(0, 3).map((concept) => (
                    <Badge key={concept} tone="neutral">
                      {concept}
                    </Badge>
                  ))}
                  {rec.conceptsEvaluated.length > 3 && (
                    <Badge tone="neutral" className="font-mono tabular">
                      +{rec.conceptsEvaluated.length - 3}
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2.5">
                  <div className="font-mono text-[11px] text-fg-3 tabular">
                    {formatDate(rec.completedAt)} · {rec.correctCount}/{rec.totalQuestions} correct
                  </div>
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => setSelectedRecord(rec)}
                  >
                    <Eye className="size-3.5" aria-hidden />
                    View correction
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Client Pagination (activates when > 5 rows) */}
          {filteredRecords.length > PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas/60 px-4 py-3 text-xs">
              <span className="font-mono text-fg-2 tabular">
                Showing {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filteredRecords.length)}{" "}
                of {filteredRecords.length} evaluations
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="xs"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="size-3.5" aria-hidden />
                  Previous
                </Button>
                <span className="px-2 font-mono text-fg-2 tabular">
                  Page {safePage} / {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="xs"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight className="size-3.5" aria-hidden />
                </Button>
              </div>
            </div>
          )}
        </Surface>
      )}

      {/* Detailed Correction Dialog */}
      <AttemptCorrectionDialog
        key={selectedRecord?.id ?? "none"}
        record={selectedRecord}
        open={Boolean(selectedRecord)}
        onOpenChange={(open) => {
          if (!open) setSelectedRecord(null);
        }}
      />
    </div>
  );
}
