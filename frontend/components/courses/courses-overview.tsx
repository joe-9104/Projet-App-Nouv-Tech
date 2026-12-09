"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, FileText, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { coursesApi } from "@/features/courses/courses.api";
import { useDocuments } from "@/features/documents/use-documents";
import { DocumentStatusBadge } from "@/components/documents/document-status";
import { UploadDocumentDialog } from "@/components/documents/upload-dialog";
import { Button } from "@/components/ui/button";
import { PageHeader, SectionHeader, Surface } from "@/components/ui/surface";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Enter } from "@/components/motion";
import { NotIntegratedError } from "@/lib/api/errors";
import { timeAgo } from "@/lib/utils";

function CoursesContent() {
  const [uploadOpen, setUploadOpen] = useState(false);
  const docsQuery = useDocuments();
  const realDocs = docsQuery.data?.results ?? [];

  async function handleNewCourse() {
    try {
      await coursesApi.create({ code: "NEW", title: "New Course" });
    } catch (err) {
      toast.info("Course collections endpoint not yet available", {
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
          description="Organize your university course materials and jump straight into your uploaded PDFs."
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

      <Surface className="p-6">
        <EmptyState
          icon={BookOpen}
          title="No courses created yet"
          description="Server-side course collections (GET / POST /api/courses/) are not yet connected on the backend. You can upload and study your real course PDFs immediately below."
          action={
            <Button variant="gold" size="sm" onClick={() => setUploadOpen(true)}>
              <Upload />
              Upload a course PDF
            </Button>
          }
        />
      </Surface>

      <Surface className="p-6">
        <SectionHeader
          title="Your uploaded course PDFs"
          description="Live documents stored in your account."
          action={
            <Button asChild variant="secondary" size="xs">
              <Link href="/documents">
                Manage library
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          }
        />

        <div className="mt-4">
          {docsQuery.isLoading ? (
            <div className="space-y-2.5">
              <div className="skeleton h-12 rounded-lg" />
              <div className="skeleton h-12 rounded-lg" />
            </div>
          ) : docsQuery.isError ? (
            <ErrorState
              title="Could not load your documents"
              description="Check that the Django backend is running and try again."
              onRetry={() => docsQuery.refetch()}
            />
          ) : realDocs.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents uploaded yet"
              description="Upload your first lecture PDF to index it and study in the AI Workspace."
              action={
                <Button variant="primary" size="sm" onClick={() => setUploadOpen(true)}>
                  <Upload />
                  Upload PDF
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-line-subtle rounded-lg border border-line">
              {realDocs.map((doc) => (
                <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="size-4 shrink-0 text-fg-3" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-fg">{doc.original_filename}</p>
                      <p className="text-xs text-fg-3">Uploaded {timeAgo(doc.created_at)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <DocumentStatusBadge status={doc.status} />
                    <Button asChild variant="secondary" size="xs">
                      <Link href={`/workspace/${doc.id}`}>
                        Study
                        <ArrowRight className="size-3" />
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Surface>

      <UploadDocumentDialog open={uploadOpen} onOpenChange={setUploadOpen} />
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
