"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, BookOpen, FileText, Network, Plus, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { coursesApi } from "@/features/courses/courses.api";
import { useDocuments } from "@/features/documents/use-documents";
import { useDocumentCourseTags } from "@/features/courses/local-course-tags";
import { PreviewBanner, PreviewBadge } from "@/components/preview";
import { MasteryBadge } from "@/components/analytics/mastery-badges";
import { DocumentStatusBadge } from "@/components/documents/document-status";
import { UploadDocumentDialog } from "@/components/documents/upload-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionHeader, Surface } from "@/components/ui/surface";
import { Tabs, TabList } from "@/components/ui/tabs";
import { Enter, Stagger, StaggerItem } from "@/components/motion";
import { previewConcepts, previewCourses } from "@/mocks/learning";
import { masteryState } from "@/lib/mastery";
import { NotIntegratedError } from "@/lib/api/errors";
import { cn, timeAgo } from "@/lib/utils";

function CoursesContent() {
  const searchParams = useSearchParams();
  const initialCourse = searchParams.get("course") || "all";
  const [selectedCourse, setSelectedCourse] = useState<string>(initialCourse);
  const [uploadOpen, setUploadOpen] = useState(false);

  const docsQuery = useDocuments();
  const { courseMap } = useDocumentCourseTags();

  useEffect(() => {
    const param = searchParams.get("course");
    if (param) setSelectedCourse(param);
  }, [searchParams]);

  const visibleCourses =
    selectedCourse === "all"
      ? previewCourses
      : previewCourses.filter((c) => c.id === selectedCourse);

  const realDocs = docsQuery.data?.results ?? [];
  const filteredRealDocs =
    selectedCourse === "all"
      ? realDocs
      : realDocs.filter((d) => courseMap[d.id] === selectedCourse);

  async function handleNewCourse() {
    try {
      await coursesApi.create({ code: "NEW", title: "New Course" });
    } catch (err) {
      toast.info("Course creation pending backend endpoint", {
        description: err instanceof NotIntegratedError ? err.message : "POST /api/courses/ is not available yet.",
      });
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-7 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow="Academic Curriculum"
          title="My Courses"
          description="Explore course collections, inspect concept-level mastery states, and launch grounded study or targeted quizzes."
          actions={
            <>
              <Button variant="secondary" onClick={handleNewCourse}>
                <Plus />
                New course
              </Button>
              <Button variant="gold" onClick={() => setUploadOpen(true)}>
                <Upload />
                Upload PDF
              </Button>
            </>
          }
        />
      </Enter>

      <PreviewBanner feature="courses" />

      {/* Course Selector Tabs */}
      <Tabs value={selectedCourse} onValueChange={setSelectedCourse}>
        <TabList
          variant="pill"
          value={selectedCourse}
          aria-label="Filter courses"
          items={[
            { value: "all", label: "All Courses", count: previewCourses.length },
            ...previewCourses.map((c) => ({ value: c.id, label: c.code })),
          ]}
        />
      </Tabs>

      {/* Course Collections Architectural Layout */}
      <Stagger className="grid gap-6 lg:grid-cols-2">
        {visibleCourses.map((course) => {
          const courseConcepts = previewConcepts.filter((c) => c.courseId === course.id);
          const taggedDocsCount = realDocs.filter((d) => courseMap[d.id] === course.id).length;
          const mastery = course.mastery ?? 0;
          const barTone =
            mastery >= 80 ? "bg-success" : mastery >= 65 ? "bg-gold" : "bg-danger";

          return (
            <StaggerItem key={course.id}>
              <Surface className="flex h-full flex-col justify-between p-6">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-gold-ink">{course.code}</span>
                        <span className="text-fg-3">·</span>
                        <span className="text-xs text-fg-2">{course.semester}</span>
                      </div>
                      <h2 className="mt-1 text-lg font-semibold text-fg">{course.title}</h2>
                    </div>

                    <div className="text-right">
                      <span className="font-mono text-xl font-semibold tabular text-fg">
                        {course.mastery !== null ? `${course.mastery}%` : "—"}
                      </span>
                      <p className="text-[11px] text-fg-3">Calibrated mastery</p>
                    </div>
                  </div>

                  <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                    <div className={cn("h-full rounded-full", barTone)} style={{ width: `${mastery}%` }} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-fg-2">
                    <span>
                      {course.masteredConcepts} of {course.conceptCount} concepts mastered
                    </span>
                    <span className="font-mono">
                      {taggedDocsCount} local PDF{taggedDocsCount === 1 ? "" : "s"} tagged
                    </span>
                  </div>

                  {/* Concept breakdown inside course */}
                  <div className="mt-5">
                    <p className="eyebrow mb-2">Tracked concepts</p>
                    <div className="divide-y divide-line-subtle rounded-lg border border-line-subtle bg-canvas/55">
                      {courseConcepts.map((concept) => {
                        const state = masteryState(concept.accuracy, concept.observations);
                        return (
                          <div key={concept.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
                            <div className="min-w-0">
                              <p className="truncate font-medium text-fg">{concept.name}</p>
                              <p className="font-mono text-[11px] text-fg-3">{concept.observations} obs</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2.5">
                              <span className="font-mono text-xs tabular text-fg-2">
                                {state === "unknown" ? "—" : `${concept.accuracy}%`}
                              </span>
                              <MasteryBadge state={state} />
                              <Link
                                href={`/quizzes?courseId=${course.id}&conceptId=${concept.id}`}
                                className="text-xs font-medium text-fg underline decoration-line underline-offset-4 hover:decoration-gold"
                              >
                                Quiz
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-4">
                  <Link
                    href={`/knowledge-map?course=${course.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-2 transition-colors hover:text-fg"
                  >
                    <Network className="size-3.5" />
                    Inspect in Knowledge Map
                  </Link>
                  <div className="flex items-center gap-2">
                    <Button asChild variant="secondary" size="xs">
                      <Link href={`/quizzes?courseId=${course.id}`}>Practice quiz</Link>
                    </Button>
                    <Button asChild variant="primary" size="xs">
                      <Link href="/workspace/demo-cs229">
                        <Sparkles className="size-3 text-gold" />
                        Study workspace
                      </Link>
                    </Button>
                  </div>
                </div>
              </Surface>
            </StaggerItem>
          );
        })}
      </Stagger>

      {/* Tagged Real Documents Section */}
      <section className="space-y-3">
        <SectionHeader
          title={
            <span className="inline-flex items-center gap-2">
              Your uploaded PDFs {selectedCourse !== "all" ? `for ${visibleCourses[0]?.code ?? ""}` : ""}
              <Badge tone="success">Live</Badge>
              <PreviewBadge feature="courses" className="hidden sm:inline-flex" />
            </span>
          }
          description="Real documents from your Django account. Assign course tags from the Document Library."
          action={
            <Link href="/documents" className="inline-flex items-center gap-1 text-xs font-medium text-fg-2 hover:text-fg">
              Manage all documents
              <ArrowRight className="size-3.5" />
            </Link>
          }
        />

        <Surface className="overflow-hidden">
          {filteredRealDocs.length === 0 ? (
            <div className="flex flex-col items-center justify-between gap-3 px-6 py-8 text-center sm:flex-row sm:text-left">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-fg-2">
                  <BookOpen className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-fg">
                    {selectedCourse === "all"
                      ? "No PDFs uploaded yet"
                      : `No uploaded PDFs assigned to ${visibleCourses[0]?.code ?? "this course"}`}
                  </p>
                  <p className="text-xs text-fg-2">Upload a PDF and tag it to organize your semester material.</p>
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setUploadOpen(true)}>
                <Upload />
                Upload PDF
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-line-subtle">
              {filteredRealDocs.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="size-4 shrink-0 text-fg-2" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-fg">{doc.original_filename}</p>
                      <p className="font-mono text-xs text-fg-3">Added {timeAgo(doc.created_at)}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <DocumentStatusBadge status={doc.status} />
                    <Button asChild variant="secondary" size="xs">
                      <Link href={`/workspace/${doc.id}`}>Study →</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </section>

      <UploadDocumentDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        defaultCourseId={selectedCourse !== "all" ? selectedCourse : "unassigned"}
      />
    </div>
  );
}

export function CoursesOverview() {
  return (
    <Suspense>
      <CoursesContent />
    </Suspense>
  );
}
