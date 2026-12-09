"use client";

import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  FileText,
  History,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/input";
import { PageHeader, SectionHeader, Surface } from "@/components/ui/surface";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controls";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PreviewBanner } from "@/components/preview";
import { MasteryBadge } from "@/components/analytics/mastery-badges";
import { Enter } from "@/components/motion";
import { useDocuments } from "@/features/documents/use-documents";
import { quizzesApi } from "@/features/quizzes/quizzes.api";
import {
  buildCalibratedQuiz,
  COURSE_LECTURE_MATERIALS,
  getMaterialsForCourse,
} from "@/features/quizzes/course-materials";
import {
  clearActiveSession,
  createActiveSession,
  formatClockTimer,
  loadActiveSession,
  loadCompletedAttempts,
  SAMPLE_COMPLETED_ATTEMPT,
  saveActiveSession,
} from "@/features/quizzes/quiz-store";
import {
  DIFFICULTY_META,
  QUESTION_TYPE_META,
  type ActiveQuizPayload,
  type ActiveQuizSession,
  type CompletedQuizAttempt,
  type CuratedAssessmentPreset,
  type QuestionCount,
  type QuestionTypeId,
  type QuizDifficulty,
} from "@/features/quizzes/quiz-types";
import { previewConcepts, previewCourses } from "@/mocks/learning";
import { MASTERY_META, masteryState } from "@/lib/mastery";
import { cn } from "@/lib/utils";
import { QuizBlueprintCard } from "./quiz-blueprint-card";
import { QuizRecommendedSection } from "./quiz-recommended-section";

const quizStudioSchema = z.object({
  courseId: z.string().min(1, "Choose a course."),
  documentId: z.string().min(1, "Select a source document or lecture."),
  chapterId: z.string().min(1, "Select a section scope."),
  conceptIds: z.array(z.string()).min(1, "Select at least one target concept."),
  questionCount: z.union([z.literal(5), z.literal(8), z.literal(10)]),
  difficulty: z.enum(["foundational", "exam", "research"]),
  questionTypes: z
    .array(z.enum(["single-qcm", "conceptual-derivation", "multi-select"]))
    .min(1, "Select at least one question format."),
});

type QuizStudioFormValues = z.infer<typeof quizStudioSchema>;

export interface QuizCenterInitialParams {
  courseId?: string;
  conceptId?: string;
  documentId?: string;
  difficulty?: string;
  count?: string;
}

function defaultConceptsForCourse(courseId: string): string[] {
  const concepts = previewConcepts.filter((c) => c.courseId === courseId);
  // Prioritize concepts needing work or calibration first
  const priority = concepts.filter((c) => {
    const s = masteryState(c.accuracy, c.observations);
    return s === "low" || s === "developing" || s === "unknown";
  });
  const chosen = (priority.length > 0 ? priority : concepts).slice(0, 3);
  return chosen.map((c) => c.id);
}

function resolveInitialValues(params?: QuizCenterInitialParams): QuizStudioFormValues {
  let courseId = previewCourses[0].id;
  let explicitConceptId: string | undefined;

  if (params?.conceptId) {
    const foundConcept = previewConcepts.find((c) => c.id === params.conceptId);
    if (foundConcept) {
      courseId = foundConcept.courseId;
      explicitConceptId = foundConcept.id;
    }
  }

  if (params?.courseId && previewCourses.some((c) => c.id === params.courseId)) {
    courseId = params.courseId;
  }

  let documentId = getMaterialsForCourse(courseId)[0]?.id ?? COURSE_LECTURE_MATERIALS[0].id;
  if (params?.documentId) {
    const matchingLecture = COURSE_LECTURE_MATERIALS.find(
      (m) => m.id === params.documentId || m.workspaceId === params.documentId,
    );
    if (matchingLecture) {
      courseId = matchingLecture.courseId;
      documentId = matchingLecture.id;
    } else {
      // May be a real uploaded document UUID from /documents or /workspace/<uuid>
      documentId = `real:${params.documentId}`;
    }
  }

  const parsedCount: QuestionCount =
    params?.count === "5" ? 5 : params?.count === "10" ? 10 : 8;
  const parsedDiff: QuizDifficulty =
    params?.difficulty === "foundational" ||
    params?.difficulty === "exam" ||
    params?.difficulty === "research"
      ? params.difficulty
      : "exam";

  const conceptIds = explicitConceptId
    ? [explicitConceptId]
    : defaultConceptsForCourse(courseId);

  return {
    courseId,
    documentId,
    chapterId: "all",
    conceptIds,
    questionCount: parsedCount,
    difficulty: parsedDiff,
    questionTypes: ["single-qcm", "conceptual-derivation"],
  };
}

const QUESTION_COUNTS: QuestionCount[] = [5, 8, 10];
const DIFFICULTIES: QuizDifficulty[] = ["foundational", "exam", "research"];
const QUESTION_TYPES: QuestionTypeId[] = [
  "single-qcm",
  "conceptual-derivation",
  "multi-select",
];
const emptySubscribe = () => () => {};

export function QuizCenterClient({
  initialParams,
}: {
  initialParams?: QuizCenterInitialParams;
}) {
  const router = useRouter();
  const formId = useId();
  const docsQuery = useDocuments();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [activeSession, setActiveSession] = useState<ActiveQuizSession | null>(() =>
    loadActiveSession(),
  );
  const [storedAttempts] = useState<CompletedQuizAttempt[]>(() => loadCompletedAttempts());
  const [isGenerating, setIsGenerating] = useState(false);
  const [integrationNote, setIntegrationNote] = useState<string | null>(null);

  const recentAttempts = useMemo<CompletedQuizAttempt[]>(() => {
    if (!hydrated) return [SAMPLE_COMPLETED_ATTEMPT];
    return storedAttempts.length > 0
      ? [...storedAttempts, SAMPLE_COMPLETED_ATTEMPT]
      : [SAMPLE_COMPLETED_ATTEMPT];
  }, [hydrated, storedAttempts]);

  const initialDefaults = useMemo(
    () => resolveInitialValues(initialParams),
    [initialParams],
  );

  const form = useForm<QuizStudioFormValues>({
    resolver: zodResolver(quizStudioSchema),
    defaultValues: initialDefaults,
  });

  // Re-apply initialDefaults if query params change via client navigation
  useEffect(() => {
    form.reset(initialDefaults);
  }, [initialDefaults, form]);

  const values = useWatch({ control: form.control });
  const courseId = values.courseId ?? initialDefaults.courseId;
  const documentId = values.documentId ?? initialDefaults.documentId;
  const chapterId = values.chapterId ?? "all";
  const conceptIds = useMemo(() => values.conceptIds ?? [], [values.conceptIds]);
  const questionCount = (values.questionCount ?? 8) as QuestionCount;
  const difficulty = (values.difficulty ?? "exam") as QuizDifficulty;
  const questionTypes = (values.questionTypes ?? ["single-qcm"]) as QuestionTypeId[];

  const readyDocs = useMemo(
    () => (docsQuery.data?.results ?? []).filter((d) => d.status === "ready"),
    [docsQuery.data],
  );
  const busyDocs = useMemo(
    () =>
      (docsQuery.data?.results ?? []).filter(
        (d) => d.status === "pending" || d.status === "processing",
      ),
    [docsQuery.data],
  );

  // If initialParams passed a real documentId that doesn't exist in readyDocs after fetch finishes, fall back gracefully
  useEffect(() => {
    if (
      docsQuery.isSuccess &&
      documentId.startsWith("real:") &&
      !readyDocs.some((d) => `real:${d.id}` === documentId)
    ) {
      const fallback = getMaterialsForCourse(courseId)[0]?.id ?? COURSE_LECTURE_MATERIALS[0].id;
      form.setValue("documentId", fallback);
    }
  }, [docsQuery.isSuccess, documentId, readyDocs, courseId, form]);

  const activeCourse =
    previewCourses.find((c) => c.id === courseId) ?? previewCourses[0];
  const courseMaterials = useMemo(() => getMaterialsForCourse(courseId), [courseId]);
  const courseConcepts = useMemo(
    () => previewConcepts.filter((c) => c.courseId === courseId),
    [courseId],
  );

  const selectedRealDoc = useMemo(() => {
    if (!documentId.startsWith("real:")) return null;
    const rawId = documentId.slice("real:".length);
    return readyDocs.find((d) => d.id === rawId) ?? null;
  }, [documentId, readyDocs]);

  const selectedMaterial = useMemo(
    () =>
      COURSE_LECTURE_MATERIALS.find((m) => m.id === documentId) ??
      courseMaterials[0] ??
      COURSE_LECTURE_MATERIALS[0],
    [documentId, courseMaterials],
  );

  const availableChapters = useMemo(() => {
    if (selectedRealDoc) {
      return [
        {
          id: "all",
          label: "All indexed sections (Full PDF)",
          sectionRange: "All sections",
          pageRange: "Full document",
          conceptIds: courseConcepts.map((c) => c.id),
        },
      ];
    }
    return selectedMaterial.chapters;
  }, [selectedRealDoc, selectedMaterial, courseConcepts]);

  const activeChapter =
    availableChapters.find((ch) => ch.id === chapterId) ?? availableChapters[0];

  const selectedConcepts = useMemo(
    () =>
      conceptIds
        .map((id) => previewConcepts.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [conceptIds],
  );

  const unselectedCourseConcepts = useMemo(
    () => courseConcepts.filter((c) => !conceptIds.includes(c.id)),
    [courseConcepts, conceptIds],
  );

  function handleCourseChange(nextCourseId: string) {
    form.setValue("courseId", nextCourseId, { shouldValidate: true });
    const firstMaterial = getMaterialsForCourse(nextCourseId)[0];
    if (!documentId.startsWith("real:") && firstMaterial) {
      form.setValue("documentId", firstMaterial.id, { shouldValidate: true });
    }
    form.setValue("chapterId", "all", { shouldValidate: true });
    form.setValue("conceptIds", defaultConceptsForCourse(nextCourseId), {
      shouldValidate: true,
    });
  }

  function handleDocumentChange(nextDocId: string) {
    form.setValue("documentId", nextDocId, { shouldValidate: true });
    form.setValue("chapterId", "all", { shouldValidate: true });
  }

  function handleChapterChange(nextChapterId: string) {
    form.setValue("chapterId", nextChapterId, { shouldValidate: true });
    const found = availableChapters.find((ch) => ch.id === nextChapterId);
    if (found && nextChapterId !== "all" && found.conceptIds.length > 0) {
      form.setValue("conceptIds", found.conceptIds, { shouldValidate: true });
    }
  }

  function toggleConcept(id: string) {
    const next = conceptIds.includes(id)
      ? conceptIds.filter((c) => c !== id)
      : [...conceptIds, id];
    form.setValue("conceptIds", next, { shouldValidate: true });
  }

  function toggleQuestionType(typeId: QuestionTypeId) {
    const exists = questionTypes.includes(typeId);
    if (exists && questionTypes.length === 1) return; // keep at least 1 active
    const next = exists
      ? questionTypes.filter((t) => t !== typeId)
      : [...questionTypes, typeId];
    form.setValue("questionTypes", next, { shouldValidate: true });
  }

  async function launchAssessment(
    data: QuizStudioFormValues,
    customTitle?: string,
  ) {
    setIsGenerating(true);
    setIntegrationNote(null);

    const realDoc = data.documentId.startsWith("real:")
      ? readyDocs.find((d) => `real:${d.id}` === data.documentId)
      : undefined;
    const mat =
      COURSE_LECTURE_MATERIALS.find((m) => m.id === data.documentId) ??
      getMaterialsForCourse(data.courseId)[0] ??
      COURSE_LECTURE_MATERIALS[0];
    const chap =
      mat.chapters.find((c) => c.id === data.chapterId) ?? mat.chapters[0];

    let built: ActiveQuizPayload | null = null;

    // PDF réellement importé (UUID) -> génération par System B ; cours de démonstration -> banque locale
    if (realDoc) {
      try {
        built = await quizzesApi.generate({
  course_id: data.courseId,
  document_id: realDoc.id,

  // Ne pas envoyer les concepts du cours de démonstration
  concept_ids: [],

  // Recherche générale dans le contenu du PDF
  query:
    "Génère un QCM général à partir du contenu de ce document. " +
    "Couvre les définitions, les concepts principaux et les notions importantes.",

  // Première génération générale, sans utiliser les faiblesses de CS229
  mode: "general",

  count: data.questionCount,
  difficulty: data.difficulty,
  types: data.questionTypes,
  document_title: realDoc.original_filename,
  chapter_id: "all",
  chapter_label: "All indexed sections (Uploaded PDF)",
  title: customTitle,
});
      } catch (err) {
        const reason = err instanceof Error ? err.message : "Quiz service unavailable.";
        setIntegrationNote(reason);
        toast.error("Could not generate a live quiz", {
          description: `${reason} Loading the local preview bank instead.`,
        });
      }
    }

    if (!built) {
      built = buildCalibratedQuiz({
        courseId: data.courseId,
        documentId: realDoc ? realDoc.id : mat.id,
        documentTitle: realDoc ? realDoc.original_filename : mat.title,
        workspaceId: realDoc ? realDoc.id : mat.workspaceId,
        chapterId: realDoc ? "all" : chap.id,
        chapterLabel: realDoc ? "All indexed sections (Uploaded PDF)" : chap.label,
        conceptIds: data.conceptIds,
        count: data.questionCount,
        difficulty: data.difficulty,
        questionTypes: data.questionTypes,
        customTitle,
        realDocumentMeta: realDoc
          ? { id: realDoc.id, originalFilename: realDoc.original_filename }
          : undefined,
      });
    }

    const session = createActiveSession(built);
    saveActiveSession(session);
    setActiveSession(session);
    setIsGenerating(false);
    router.push("/quizzes/session");
  }

  function handleLoadPreset(preset: CuratedAssessmentPreset) {
    form.reset({
      courseId: preset.courseId,
      documentId: preset.documentId,
      chapterId: preset.chapterId,
      conceptIds: preset.conceptIds,
      questionCount: preset.questionCount,
      difficulty: preset.difficulty,
      questionTypes: preset.questionTypes,
    });
    toast("Blueprint updated", {
      description: `Loaded "${preset.title}" into the Quiz Creation Studio.`,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleQuickStartPreset(preset: CuratedAssessmentPreset) {
    void launchAssessment(
      {
        courseId: preset.courseId,
        documentId: preset.documentId,
        chapterId: preset.chapterId,
        conceptIds: preset.conceptIds,
        questionCount: preset.questionCount,
        difficulty: preset.difficulty,
        questionTypes: preset.questionTypes,
      },
      preset.title,
    );
  }

  const hasPrefillQuery = Boolean(
    initialParams?.courseId || initialParams?.conceptId || initialParams?.documentId,
  );

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow="Assessment & Retrieval Practice"
          title="Quiz Center"
          description="Generate concept-grounded assessments from your indexed course documents, calibrate mastery confidence, and review page-cited explanations."
          actions={
            <>
              <Button variant="secondary" size="sm" asChild>
                <Link href="/quizzes/history">
                  <History className="size-4" aria-hidden />
                  Evaluation History
                </Link>
              </Button>
              <Button variant="secondary" size="sm" asChild>
                <Link href="/quizzes/results">
                  Latest Results Report
                </Link>
              </Button>
            </>
          }
        />
      </Enter>

      <PreviewBanner feature="quizzes" />

      {/* Active Session Resume Strip */}
      {hydrated && activeSession && (
        <Enter y={6}>
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-gold-line bg-gold-tint/85 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
            <div className="flex items-start gap-3">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold animate-pulse-dot" aria-hidden />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gold-ink">
                    Session in progress
                  </span>
                  <span className="font-mono text-xs text-fg-2 tabular">
                    {Object.keys(activeSession.answers).length}/{activeSession.quiz.questions.length} answered ·{" "}
                    {formatClockTimer(activeSession.remainingSeconds)} left
                  </span>
                </div>
                <p className="mt-0.5 text-sm font-semibold text-fg">
                  {activeSession.quiz.courseCode} — {activeSession.quiz.title}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  clearActiveSession();
                  setActiveSession(null);
                  toast("Discarded unfinished quiz session.");
                }}
              >
                <Trash2 className="size-3.5" aria-hidden />
                Discard
              </Button>
              <Button variant="primary" size="sm" asChild>
                <Link href="/quizzes/session">
                  <Play className="size-3.5 fill-current" aria-hidden />
                  Resume Session
                </Link>
              </Button>
            </div>
          </div>
        </Enter>
      )}

      {/* Main Studio + Live Blueprint Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <form
          id={formId}
          onSubmit={form.handleSubmit((data) => launchAssessment(data))}
          className="space-y-6 lg:col-span-7"
          noValidate
        >
          <Surface className="divide-y divide-line">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 sm:px-6">
              <SectionHeader
                title="Quiz Creation Studio"
                description="Scope your source material, target concepts, and exam rigor."
              />
              {hasPrefillQuery && (
                <Badge tone="gold" className="gap-1">
                  Prefilled from deep link
                  <button
                    type="button"
                    onClick={() => router.replace("/quizzes")}
                    className="ml-0.5 rounded-full p-0.5 hover:bg-gold-line/50"
                    aria-label="Clear deep-link prefill"
                  >
                    <RotateCcw className="size-2.5" />
                  </button>
                </Badge>
              )}
            </div>

            {/* Scope: Course, Document, Chapter */}
            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  label="Course"
                  htmlFor="quiz-course"
                  error={form.formState.errors.courseId?.message}
                >
                  <Select value={courseId} onValueChange={handleCourseChange}>
                    <SelectTrigger id="quiz-course" aria-label="Select course">
                      <SelectValue placeholder="Select a course" />
                    </SelectTrigger>
                    <SelectContent>
                      {previewCourses.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          <span className="font-mono text-xs font-medium text-fg-2">
                            {c.code}
                          </span>{" "}
                          — {c.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field
                  label="Chapter / Section"
                  htmlFor="quiz-chapter"
                  error={form.formState.errors.chapterId?.message}
                >
                  <Select value={activeChapter.id} onValueChange={handleChapterChange}>
                    <SelectTrigger id="quiz-chapter" aria-label="Select chapter or section">
                      <SelectValue placeholder="Select section" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableChapters.map((ch) => (
                        <SelectItem key={ch.id} value={ch.id}>
                          {ch.label} ({ch.pageRange})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              <Field
                label="Source Document"
                htmlFor="quiz-document"
                error={form.formState.errors.documentId?.message}
                action={
                  <Link
                    href="/documents"
                    className="inline-flex items-center gap-1 text-xs font-medium text-fg-2 transition-colors hover:text-fg"
                  >
                    <Upload className="size-3" aria-hidden />
                    Manage PDFs
                  </Link>
                }
                hint={
                  selectedRealDoc
                    ? "Your uploaded PDF is ready. The quiz will be generated by the AI from its indexed content."
                    : readyDocs.length > 0
                      ? `${readyDocs.length} uploaded PDF${readyDocs.length === 1 ? "" : "s"} available from your Document Library alongside preview course lectures.`
                      : busyDocs.length > 0
                        ? `${busyDocs.length} uploaded PDF currently indexing — will unlock once status reaches Ready.`
                        : "Select a course lecture below, or upload your own PDFs in Document Library."
                }
              >
                <Select value={documentId} onValueChange={handleDocumentChange}>
                  <SelectTrigger id="quiz-document" aria-label="Select source document">
                    <SelectValue placeholder="Select document" />
                  </SelectTrigger>
                  <SelectContent>
                    {readyDocs.length > 0 && (
                      <>
                        <div className="px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-success">
                          Your Uploaded PDFs (Live API)
                        </div>
                        {readyDocs.map((doc) => (
                          <SelectItem key={doc.id} value={`real:${doc.id}`}>
                            {doc.original_filename} · Ready
                          </SelectItem>
                        ))}
                        <div className="my-1 h-px bg-line-subtle" />
                      </>
                    )}
                    <div className="px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-fg-3">
                      {activeCourse.code} Course Material (Preview)
                    </div>
                    {courseMaterials.map((mat) => (
                      <SelectItem key={mat.id} value={mat.id}>
                        {mat.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            {/* Target Concepts Multi-Select Chips */}
            <div className="space-y-3 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[13px] font-medium text-fg">Target Concepts</span>
                  <p className="text-xs text-fg-2">
                    Questions are weighted toward your selected concepts and their prerequisites.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      form.setValue("conceptIds", defaultConceptsForCourse(courseId), {
                        shouldValidate: true,
                      })
                    }
                    className="text-xs font-medium text-fg-2 underline decoration-line underline-offset-4 hover:text-fg hover:decoration-gold"
                  >
                    Focus weak &amp; unknown
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {selectedConcepts.map((concept) => {
                  const state = masteryState(concept.accuracy, concept.observations);
                  const meta = MASTERY_META[state];
                  return (
                    <span
                      key={concept.id}
                      className="inline-flex h-8 items-center gap-2 rounded-md border border-gold-line bg-gold-tint pl-2.5 pr-1.5 text-[13px] font-medium text-fg transition-colors"
                    >
                      <span
                        aria-hidden
                        title={meta.label}
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          state === "unknown" &&
                            "border border-dashed border-fg-3 !bg-transparent",
                        )}
                        style={state === "unknown" ? undefined : { background: meta.color }}
                      />
                      <span>{concept.name}</span>
                      <button
                        type="button"
                        onClick={() => toggleConcept(concept.id)}
                        className="flex size-5 items-center justify-center rounded text-gold-ink transition-colors hover:bg-gold/25 hover:text-ink"
                        aria-label={`Remove ${concept.name}`}
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  );
                })}

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={unselectedCourseConcepts.length === 0}
                    >
                      <Plus className="size-3.5" aria-hidden />
                      Add concept
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-72">
                    <DropdownMenuLabel>
                      {activeCourse.code} concepts ({unselectedCourseConcepts.length} available)
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {unselectedCourseConcepts.map((concept) => {
                      const state = masteryState(concept.accuracy, concept.observations);
                      return (
                        <DropdownMenuItem
                          key={concept.id}
                          onSelect={() => toggleConcept(concept.id)}
                          className="justify-between gap-2"
                        >
                          <span className="truncate font-medium">{concept.name}</span>
                          <MasteryBadge state={state} />
                        </DropdownMenuItem>
                      );
                    })}
                    {unselectedCourseConcepts.length > 1 && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() =>
                            form.setValue(
                              "conceptIds",
                              courseConcepts.map((c) => c.id),
                              { shouldValidate: true },
                            )
                          }
                          className="text-xs font-medium text-gold-ink"
                        >
                          Select all {courseConcepts.length} concepts in {activeCourse.code}
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {form.formState.errors.conceptIds?.message && (
                <p role="alert" className="text-xs text-danger-ink">
                  {form.formState.errors.conceptIds.message}
                </p>
              )}
            </div>

            {/* Calibration Controls: Count, Difficulty, Question Types */}
            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
                {/* Number of Questions Segmented Control */}
                <div className="space-y-2 sm:col-span-5">
                  <span className="block text-[13px] font-medium text-fg">
                    Number of Questions
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Number of questions"
                    className="grid grid-cols-3 rounded-lg border border-line bg-surface-2 p-1"
                  >
                    {QUESTION_COUNTS.map((cnt) => {
                      const active = questionCount === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            form.setValue("questionCount", cnt, { shouldValidate: true })
                          }
                          className={cn(
                            "h-8 rounded-md font-mono text-[13px] font-medium tabular transition-all",
                            active
                              ? "bg-surface text-fg shadow-xs ring-1 ring-line"
                              : "text-fg-2 hover:text-fg",
                          )}
                        >
                          {cnt} Qs
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Difficulty Segmented Control */}
                <div className="space-y-2 sm:col-span-7">
                  <span className="block text-[13px] font-medium text-fg">Difficulty</span>
                  <div
                    role="radiogroup"
                    aria-label="Quiz difficulty"
                    className="grid grid-cols-3 rounded-lg border border-line bg-surface-2 p-1"
                  >
                    {DIFFICULTIES.map((diff) => {
                      const active = difficulty === diff;
                      return (
                        <button
                          key={diff}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            form.setValue("difficulty", diff, { shouldValidate: true })
                          }
                          className={cn(
                            "h-8 truncate rounded-md px-2 text-xs font-medium transition-all",
                            active
                              ? "bg-surface text-fg shadow-xs ring-1 ring-line"
                              : "text-fg-2 hover:text-fg",
                          )}
                        >
                          {DIFFICULTY_META[diff].label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <p className="text-xs text-fg-2">{DIFFICULTY_META[difficulty].description}</p>

              {/* Question Types Toggle Pills */}
              <div className="space-y-2 pt-1">
                <span className="block text-[13px] font-medium text-fg">
                  Question Formats
                </span>
                <div
                  role="group"
                  aria-label="Question formats"
                  className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
                >
                  {QUESTION_TYPES.map((tId) => {
                    const active = questionTypes.includes(tId);
                    const meta = QUESTION_TYPE_META[tId];
                    return (
                      <button
                        key={tId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleQuestionType(tId)}
                        className={cn(
                          "flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-all",
                          active
                            ? "border-gold-line bg-gold-tint/75 text-fg"
                            : "border-line bg-surface text-fg-2 hover:border-[#cfcfca] hover:text-fg",
                        )}
                      >
                        <span className="flex w-full items-center justify-between gap-2 text-[13px] font-medium text-fg">
                          <span className="truncate">{meta.label}</span>
                          <span
                            className={cn(
                              "flex size-4 shrink-0 items-center justify-center rounded-full border",
                              active
                                ? "border-ink bg-ink text-gold"
                                : "border-line bg-surface-2 text-transparent",
                            )}
                          >
                            <Check className="size-2.5" strokeWidth={3} />
                          </span>
                        </span>
                        <span className="text-[11px] leading-4 text-fg-2">
                          {meta.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {form.formState.errors.questionTypes?.message && (
                  <p role="alert" className="text-xs text-danger-ink">
                    {form.formState.errors.questionTypes.message}
                  </p>
                )}
              </div>
            </div>

            {/* Studio Footer Quick Links */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-canvas/50 px-5 py-3.5 text-xs text-fg-2 sm:px-6">
              <span className="inline-flex items-center gap-1.5">
                <FileText className="size-3.5 text-fg-3" aria-hidden />
                Want to review lecture passages before testing?
              </span>
              <Link
                href={`/workspace/${encodeURIComponent(selectedRealDoc ? selectedRealDoc.id : selectedMaterial.workspaceId)}`}
                className="inline-flex items-center gap-1 font-medium text-fg underline decoration-line underline-offset-4 hover:decoration-gold"
              >
                Open in AI Study Workspace
                <ArrowRight className="size-3" aria-hidden />
              </Link>
            </div>
          </Surface>
        </form>

        {/* Right 5 cols: Live Sticky Assessment Blueprint */}
        <div className="lg:col-span-5">
          <QuizBlueprintCard
            course={activeCourse}
            documentLabel={
              selectedRealDoc ? selectedRealDoc.original_filename : selectedMaterial.title
            }
            isRealUploadedDoc={Boolean(selectedRealDoc)}
            chapterLabel={activeChapter.label}
            selectedConcepts={selectedConcepts}
            questionCount={questionCount}
            difficulty={difficulty}
            questionTypes={questionTypes}
            isGenerating={isGenerating}
            formId={formId}
            integrationNote={integrationNote}
          />
        </div>
      </div>

      {/* Recommended Drills & Recent Assessment History */}
      <QuizRecommendedSection
        attempts={recentAttempts}
        onQuickStartPreset={handleQuickStartPreset}
        onLoadPresetIntoStudio={handleLoadPreset}
      />
    </div>
  );
}
