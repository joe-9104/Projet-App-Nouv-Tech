"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowRight,
  FileText,
  History,
  Play,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/input";
import { PageHeader, SectionHeader, Surface } from "@/components/ui/surface";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/controls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Alert } from "@/components/ui/alert";
import { Enter } from "@/components/motion";
import { useDocuments } from "@/features/documents/use-documents";
import { quizzesApi, type BackendGeneratedQuiz } from "@/features/quizzes/quizzes.api";
import {
  clearActiveSession,
  createActiveSession,
  formatClockTimer,
  loadActiveSession,
  saveActiveSession,
} from "@/features/quizzes/quiz-store";
import {
  DIFFICULTY_META,
  type ActiveQuizSession,
  type QuestionCount,
  type QuizDifficulty,
} from "@/features/quizzes/quiz-types";
import { ApiError } from "@/lib/api/errors";
import { cn, timeAgo } from "@/lib/utils";

export interface QuizCenterInitialParams {
  courseId?: string;
  conceptId?: string;
  documentId?: string;
  difficulty?: string;
  count?: string;
}

const emptySubscribe = () => () => {};

function mapBackendQuizToSession(
  backendQuiz: BackendGeneratedQuiz,
  docFilename: string,
  difficulty: QuizDifficulty,
): ActiveQuizSession {
  const mapped: ActiveQuizSession["quiz"] = {
    id: backendQuiz.id,
    title: backendQuiz.title || `Quiz · ${docFilename}`,
    courseId: backendQuiz.document_id || "general",
    courseCode: (backendQuiz.mode || "QCM").toUpperCase(),
    documentId: backendQuiz.document_id || "",
    documentTitle: docFilename,
    workspaceId: backendQuiz.document_id || "",
    chapterId: "all",
    chapterLabel: "Source-grounded document coverage",
    difficulty,
    questionTypes: ["single-qcm"],
    targetConceptIds: Array.from(new Set(backendQuiz.questions.map((q) => q.conceptId).filter(Boolean))),
    timeLimitSeconds: Math.max(300, backendQuiz.questions.length * 90),
    isPreviewData: false,
    questions: backendQuiz.questions.map((q) => ({
      id: String(q.id),
      conceptId: q.conceptId || "general",
      concept: q.concept || "Course Concept",
      courseId: backendQuiz.document_id || "general",
      courseCode: (backendQuiz.mode || "QCM").toUpperCase(),
      documentId: backendQuiz.document_id || "",
      documentTitle: docFilename,
      chapterId: "all",
      difficulty,
      questionType: "single-qcm",
      prompt: q.prompt || q.text,
      options: q.options.map((opt) => ({ id: String(opt.id), text: opt.text })),
      correctId: "",
      explanation: "",
      source: {
        page: q.source?.page ?? 1,
        section: q.source?.section ?? docFilename,
      },
      workspaceId: backendQuiz.document_id || "",
    })),
  };

  return createActiveSession(mapped);
}

export function QuizCenterClient({
  initialParams,
}: {
  initialParams?: QuizCenterInitialParams;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const docsQuery = useDocuments();
  const quizzesQuery = useQuery({
    queryKey: ["quizzes", "list"],
    queryFn: quizzesApi.list,
    staleTime: 20_000,
    retry: false,
  });

  const readyDocs = (docsQuery.data?.results ?? []).filter((d) => d.status === "ready");

  const [selectedDocId, setSelectedDocId] = useState<string>(initialParams?.documentId ?? "");
  const [topicQuery, setTopicQuery] = useState<string>("");
  const [questionCount, setQuestionCount] = useState<QuestionCount>(
    initialParams?.count === "8" ? 8 : initialParams?.count === "10" ? 10 : 5,
  );
  const [difficulty, setDifficulty] = useState<QuizDifficulty>(
    initialParams?.difficulty === "foundational" || initialParams?.difficulty === "research"
      ? initialParams.difficulty
      : "exam",
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveQuizSession | null>(() => loadActiveSession());

  const effectiveDocId = selectedDocId || readyDocs[0]?.id || "";
  const selectedDoc = readyDocs.find((d) => d.id === effectiveDocId) ?? null;

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDoc) {
      setGenError("Upload and index at least one PDF document before generating a quiz.");
      return;
    }
    setGenError(null);
    setIsGenerating(true);
    try {
      const res = await quizzesApi.generate({
        document_id: selectedDoc.id,
        query: topicQuery.trim() || "Revision du cours",
        count: questionCount,
        difficulty,
        types: ["single-qcm"],
      });

      if (!res.quiz || !res.quiz.questions || res.quiz.questions.length === 0) {
        setGenError("The backend did not return any questions for this document. Ensure the document is indexed and LLM settings (.env.b) are configured.");
        return;
      }

      const session = mapBackendQuizToSession(res.quiz, selectedDoc.original_filename, difficulty);
      saveActiveSession(session);
      setActiveSession(session);
      void qc.invalidateQueries({ queryKey: ["quizzes", "list"] });
      toast.success(`Generated ${res.quiz.questions.length} questions from ${selectedDoc.original_filename}`);
      router.push("/quizzes/session");
    } catch (err) {
      if (err instanceof ApiError) {
        setGenError(err.message);
      } else {
        setGenError("Could not generate a quiz right now. Check that the Django backend and LLM provider are running.");
      }
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleOpenExistingQuiz(quizId: string, title: string) {
    try {
      const detail = await quizzesApi.detail(quizId);
      if (!detail.questions?.length) {
        toast.error("This quiz has no questions available.");
        return;
      }
      const session = mapBackendQuizToSession(detail, title, difficulty);
      saveActiveSession(session);
      setActiveSession(session);
      router.push("/quizzes/session");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not load quiz.");
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-7 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow="System B · Adaptive Assessment"
          title="Quiz Center"
          description="Generate real source-grounded QCM evaluations directly from your uploaded course PDFs."
          actions={
            <>
              <Button asChild variant="secondary">
                <Link href="/quizzes/history">
                  <History />
                  Evaluation History
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/documents?upload=1">
                  <Upload />
                  Upload PDF
                </Link>
              </Button>
            </>
          }
        />
      </Enter>

      {hydrated && activeSession && (
        <Surface className="flex flex-wrap items-center justify-between gap-4 border-gold-line bg-gold-tint/50 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold-ink">In-progress quiz session</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-fg">{activeSession.quiz.title}</p>
            <p className="text-xs text-fg-2">
              {Object.keys(activeSession.answers).length}/{activeSession.quiz.questions.length} answered ·{" "}
              {formatClockTimer(activeSession.remainingSeconds)} left
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearActiveSession();
                setActiveSession(null);
              }}
            >
              <Trash2 className="size-3.5" />
              Discard
            </Button>
            <Button asChild variant="gold" size="sm">
              <Link href="/quizzes/session">
                <Play className="size-3.5" />
                Resume Quiz
              </Link>
            </Button>
          </div>
        </Surface>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Quiz Generation Studio */}
        <Surface className="p-6" data-tour="quiz-studio">
          <SectionHeader
            title="Generate a New Quiz"
            description="Select one of your ready PDF documents and choose question count and difficulty."
          />

          {docsQuery.isLoading ? (
            <div className="mt-5 space-y-3">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : docsQuery.isError ? (
            <div className="mt-5">
              <ErrorState
                title="Could not load your documents"
                description="Check that the Django backend is running and retry."
                onRetry={() => docsQuery.refetch()}
              />
            </div>
          ) : readyDocs.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                icon={FileText}
                title="No indexed PDFs ready yet"
                description="Upload a course PDF and wait for its status to become Ready so System B can generate questions from your course material."
                action={
                  <Button asChild variant="gold" size="sm">
                    <Link href="/documents?upload=1">
                      <Upload />
                      Upload a course PDF
                    </Link>
                  </Button>
                }
              />
            </div>
          ) : (
            <form onSubmit={handleGenerate} className="mt-5 space-y-5">
              {genError && (
                <Alert tone="error" title="Quiz generation failed">
                  {genError}
                </Alert>
              )}

              <Field label="Source Document" htmlFor="quiz-doc-select">
                <Select value={effectiveDocId} onValueChange={setSelectedDocId}>
                  <SelectTrigger id="quiz-doc-select" className="h-11">
                    <SelectValue placeholder="Choose a ready PDF" />
                  </SelectTrigger>
                  <SelectContent>
                    {readyDocs.map((doc) => (
                      <SelectItem key={doc.id} value={doc.id}>
                        {doc.original_filename}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field
                label="Topic or focus (optional)"
                htmlFor="quiz-topic"
                hint="Leave blank to cover the whole document, or type a specific chapter/concept."
              >
                <Input
                  id="quiz-topic"
                  value={topicQuery}
                  onChange={(e) => setTopicQuery(e.target.value)}
                  placeholder="e.g. Chapter 2, probability distributions, key definitions..."
                  className="h-11"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-fg">Number of Questions</label>
                  <div className="grid grid-cols-3 gap-2">
                    {([5, 8, 10] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setQuestionCount(cnt)}
                        className={cn(
                          "h-10 rounded-lg border text-sm font-medium transition-colors",
                          questionCount === cnt
                            ? "border-gold bg-gold-tint text-ink"
                            : "border-line bg-surface text-fg-2 hover:bg-canvas",
                        )}
                      >
                        {cnt} Qs
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-fg">Difficulty</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["foundational", "exam", "research"] as const).map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setDifficulty(diff)}
                        className={cn(
                          "h-10 rounded-lg border px-2 text-xs font-medium transition-colors",
                          difficulty === diff
                            ? "border-gold bg-gold-tint text-ink"
                            : "border-line bg-surface text-fg-2 hover:bg-canvas",
                        )}
                      >
                        {DIFFICULTY_META[diff].label.split(" ")[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                variant="gold"
                size="lg"
                loading={isGenerating}
                className="w-full rounded-lg font-semibold"
              >
                <Sparkles />
                {isGenerating ? "Generating quiz from your PDF..." : "Generate Quiz"}
              </Button>
            </form>
          )}
        </Surface>

        {/* Your Generated Quizzes */}
        <Surface className="p-6" data-tour="quiz-blueprint">
          <SectionHeader
            title="Your Quizzes"
            description="Quizzes generated for your account from Django System B."
          />

          <div className="mt-4">
            {quizzesQuery.isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : quizzesQuery.isError ? (
              <ErrorState
                title="Could not load quizzes"
                description="Verify the Django backend is running and retry."
                onRetry={() => quizzesQuery.refetch()}
              />
            ) : (quizzesQuery.data ?? []).length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="No quizzes generated yet"
                description="Generate your first source-grounded quiz on the left to begin tracking your mastery."
              />
            ) : (
              <div className="divide-y divide-line-subtle rounded-lg border border-line">
                {(quizzesQuery.data ?? []).map((q) => (
                  <div key={q.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-fg">{q.title}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-fg-3">
                        <Badge tone="neutral">{q.difficulty || "auto"}</Badge>
                        <span>{q.attempts} {q.attempts === 1 ? "attempt" : "attempts"}</span>
                        <span>· {timeAgo(q.created_at)}</span>
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => handleOpenExistingQuiz(q.id, q.title)}
                    >
                      Take
                      <ArrowRight className="size-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Surface>
      </div>
    </div>
  );
}
