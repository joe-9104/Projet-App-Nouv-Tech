"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Download,
  FileText,
  FileUp,
  Info,
  MoreHorizontal,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useDocuments, useIndexDocument, useUploadDocument } from "@/features/documents/use-documents";
import { documentsApi } from "@/features/documents/documents.api";
import { useDocumentCourseTags } from "@/features/courses/local-course-tags";
import { DocumentStatusBadge, ProcessingRail } from "./document-status";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { UploadDocumentDialog, UploadValidationErrorCard, validateClientPdfDetailed, type PdfValidationIssue } from "./upload-dialog";
import { DocumentDetailDialog } from "./document-drawer";
import { DeleteDocumentDialog } from "./delete-document-dialog";
import { STATUS_META, toUiStatus, type DocumentUiStatus } from "@/lib/document-status";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PageHeader, Surface } from "@/components/ui/surface";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Enter } from "@/components/motion";
import { previewCourses } from "@/mocks/learning";
import { ApiError } from "@/lib/api/errors";
import { cn, formatDate, timeAgo } from "@/lib/utils";
import type { DocumentDto } from "@/types/api";

const STATUS_FILTERS: { value: "all" | DocumentUiStatus; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "uploaded", label: "Uploaded" },
  { value: "extracting", label: "Extracting" },
  { value: "processing", label: "Processing" },
  { value: "indexing", label: "Indexing" },
  { value: "ready", label: "Ready" },
  { value: "failed", label: "Failed" },
];

function DocumentLibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const docsQuery = useDocuments();
  const uploadMutation = useUploadDocument();
  const indexMutation = useIndexDocument();
  const { courseMap, assignCourse } = useDocumentCourseTags();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<DocumentDto | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<DocumentDto | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | DocumentUiStatus>("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "name">("newest");

  // Inline drag-and-drop dropzone state
  const inlineInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [inlineProgress, setInlineProgress] = useState(0);
  const [inlineIssue, setInlineIssue] = useState<PdfValidationIssue | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (searchParams.get("upload") === "1") {
      setUploadOpen(true);
    }
  }, [searchParams]);

  const documents = docsQuery.data?.results ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = documents.filter((d) => {
      const ui = toUiStatus(d.status);
      if (statusFilter !== "all" && ui !== statusFilter) return false;
      const tagged = courseMap[d.id] || "unassigned";
      if (courseFilter !== "all" && tagged !== courseFilter) return false;
      if (q && !d.original_filename.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name") return a.original_filename.localeCompare(b.original_filename);
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      return sortBy === "oldest" ? ta - tb : tb - ta;
    });
  }, [documents, search, statusFilter, courseFilter, sortBy, courseMap]);

  async function handleQuickDropFile(file: File | undefined) {
    if (!file || uploadMutation.isPending) return;
    const problem = validateClientPdfDetailed(file);
    if (problem) {
      setInlineIssue(problem);
      return;
    }
    setInlineIssue(null);
    setInlineProgress(8);
    try {
      const doc = await uploadMutation.mutateAsync({
        file,
        onProgress: (f) => setInlineProgress(Math.round(f * 100)),
      });
      if (courseFilter !== "all" && courseFilter !== "unassigned") {
        assignCourse(doc.id, courseFilter);
      }
      toast.success("PDF uploaded", {
        description: doc.original_filename,
        action: { label: "Study", onClick: () => router.push(`/workspace/${doc.id}`) },
      });
    } catch (err) {
      toast.error("Upload failed", {
        description: err instanceof ApiError ? err.message : "Could not upload PDF.",
      });
    } finally {
      setInlineProgress(0);
    }
  }

  function onInlineDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    void handleQuickDropFile(e.dataTransfer.files?.[0]);
  }

  async function triggerIndex(doc: DocumentDto) {
    try {
      const res = await indexMutation.mutateAsync(doc.id);
      toast.success(`Indexed ${res.chunk_count} chunks`, { description: doc.original_filename });
    } catch (err) {
      toast.error("Indexing failed", {
        description: err instanceof ApiError ? err.message : "Document could not be indexed yet.",
      });
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <Enter>
        <PageHeader
          eyebrow={
            <span className="inline-flex items-center gap-2">
              Academic Knowledge Base
              <Badge tone="success">Live Backend</Badge>
            </span>
          }
          title="Document Library"
          description="Upload university lecture PDFs, monitor extraction & vector indexing states, and launch grounded sessions in the AI Study Workspace."
          actions={
            <>
              <Button asChild variant="secondary">
                <Link href="/courses">Course collections</Link>
              </Button>
              <Button variant="gold" data-tour="doc-upload-btn" onClick={() => setUploadOpen(true)}>
                <Upload />
                Upload PDF
              </Button>
            </>
          }
        />
      </Enter>

      {/* Drag-and-drop ingestion strip */}
      <div className="space-y-3" data-tour="doc-dropzone">
        <motion.div
          animate={dragging && !reduced ? { scale: 1.006 } : { scale: 1 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onInlineDrop}
          onClick={() => {
            if (inlineInputRef.current) {
              inlineInputRef.current.value = "";
              inlineInputRef.current.click();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (inlineInputRef.current) {
                inlineInputRef.current.value = "";
                inlineInputRef.current.click();
              }
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="Drop university PDFs here to upload"
          className={cn(
            "group flex cursor-pointer flex-col items-center justify-between gap-4 rounded-xl border border-dashed px-6 py-5 transition-[border-color,background-color,box-shadow] duration-200 ease-out sm:flex-row",
            dragging
              ? "border-gold bg-gold-tint/85 ring-4 ring-gold/15"
              : "border-line bg-surface hover:border-gold-line/90 hover:bg-gold-tint/20",
          )}
        >
          <input
            ref={inlineInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => void handleQuickDropFile(e.target.files?.[0])}
          />
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <motion.div
              animate={dragging && !reduced ? { y: [0, -3, 0] } : { y: 0 }}
              transition={dragging && !reduced ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-gold-line bg-gold-tint text-ink transition-transform duration-200 group-hover:-translate-y-0.5"
            >
              <FileUp className="size-5" aria-hidden />
            </motion.div>
            <div>
              <p className="text-sm font-semibold text-fg">
                {dragging ? "Release to upload your PDF" : "Drop university PDFs here to upload & index"}
              </p>
              <p className="text-xs text-fg-2">
                Supports academic PDFs up to 10 MB · Pipeline:{" "}
                <span className="font-mono text-[11px] text-fg">Uploaded → Extracting → Processing → Indexing → Ready</span>
              </p>
            </div>
          </div>
          {uploadMutation.isPending ? (
            <div className="w-44 space-y-1.5">
              <p className="text-right font-mono text-xs tabular text-fg-2">{inlineProgress}%</p>
              <div
                role="progressbar"
                aria-label="Uploading PDF"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={inlineProgress}
                className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
              >
                <motion.div
                  className="h-full rounded-full bg-gold"
                  initial={{ width: "0%" }}
                  animate={{ width: `${Math.min(100, Math.max(6, inlineProgress))}%` }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                />
              </div>
            </div>
          ) : (
            <span className="shrink-0 rounded-md border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-fg transition-colors duration-150 group-hover:border-gold-line group-hover:bg-gold-tint/60">
              Browse files
            </span>
          )}
        </motion.div>

        <AnimatePresence>
          {inlineIssue && (
            <UploadValidationErrorCard
              issue={inlineIssue}
              onSelectAnother={() => {
                if (inlineInputRef.current) {
                  inlineInputRef.current.value = "";
                  inlineInputRef.current.click();
                }
              }}
              onDismiss={() => setInlineIssue(null)}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Processing status reference legend + Filter toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by filename…"
            leading={<Search />}
            aria-label="Search documents"
            data-tour="doc-list"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
          <Select value={courseFilter} onValueChange={setCourseFilter}>
            <SelectTrigger className="w-full lg:w-48" aria-label="Filter by course">
              <SelectValue placeholder="All courses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All courses</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {previewCourses.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as "all" | DocumentUiStatus)}>
            <SelectTrigger className="w-full lg:w-44" aria-label="Filter by processing status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={(v) => setSortBy(v as "newest" | "oldest" | "name")}>
            <SelectTrigger className="w-full lg:w-44" aria-label="Sort documents">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Sort: Newest first</SelectItem>
              <SelectItem value="oldest">Sort: Oldest first</SelectItem>
              <SelectItem value="name">Sort: Name A–Z</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Document Table Surface */}
      <Surface className="overflow-hidden">
        {docsQuery.isPending ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : docsQuery.isError ? (
          <ErrorState
            title="Could not fetch your documents"
            description={docsQuery.error instanceof Error ? docsQuery.error.message : "Check that the Django backend is running."}
            onRetry={() => void docsQuery.refetch()}
          />
        ) : documents.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No course PDFs uploaded yet"
            description="Import your lecture notes, slide decks, or papers above. You can also explore Athenia's interactive demo workspace immediately."
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button variant="gold" onClick={() => setUploadOpen(true)}>
                  <Upload />
                  Upload PDF
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/workspace/demo-cs229">
                    <Sparkles />
                    Explore Demo Workspace
                  </Link>
                </Button>
              </div>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            compact
            title="No documents match your filters"
            description="Adjust your search query, course collection, or status filter."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setCourseFilter("all");
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-line bg-canvas/70 text-xs text-fg-2">
                  <th className="px-5 py-3 font-medium">Document</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">Course</th>
                  <th className="px-4 py-3 font-medium">Processing status</th>
                  <th className="hidden px-4 py-3 font-medium lg:table-cell">Uploaded</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {filtered.map((doc) => {
                  const ui = toUiStatus(doc.status);
                  const course = previewCourses.find((c) => c.id === courseMap[doc.id]);
                  return (
                    <tr key={doc.id} className="group transition-colors hover:bg-canvas/60">
                      <td className="max-w-[280px] px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-fg-2 group-hover:border-gold-line group-hover:bg-gold-tint group-hover:text-ink">
                            <FileText className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setSelectedDoc(doc)}
                              className="block max-w-full truncate text-left text-sm font-semibold text-fg hover:underline"
                            >
                              {doc.original_filename}
                            </button>
                            <p className="truncate font-mono text-[11px] text-fg-3">
                              {STATUS_META[ui].hint}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="hidden px-4 py-3.5 md:table-cell">
                        {course ? (
                          <Badge tone="neutral" className="font-mono">
                            {course.code}
                          </Badge>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedDoc(doc)}
                            className="text-xs text-fg-3 underline decoration-dashed underline-offset-4 hover:text-fg"
                          >
                            + Assign course
                          </button>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <DocumentStatusBadge status={doc.status} />
                          <ProcessingRail status={doc.status} className="hidden sm:flex" />
                        </div>
                      </td>

                      <td className="hidden px-4 py-3.5 font-mono text-xs text-fg-2 lg:table-cell">
                        <span title={formatDate(doc.created_at)}>{timeAgo(doc.created_at)}</span>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button asChild variant="secondary" size="sm">
                            <Link href={`/workspace/${doc.id}`}>
                              <Sparkles className="text-champagne" />
                              <span className="hidden sm:inline">Study</span>
                            </Link>
                          </Button>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${doc.original_filename}`}>
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => router.push(`/workspace/${doc.id}`)}>
                                <Sparkles />
                                Open in AI Workspace
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => setSelectedDoc(doc)}>
                                <Info />
                                Document details
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem asChild>
                                <a href={documentsApi.fileUrl(doc.id)} download={doc.original_filename}>
                                  <Download />
                                  Download original PDF
                                </a>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem destructive onSelect={() => setDeletingDoc(doc)}>
                                <Trash2 />
                                Delete document
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      {/* Processing pipeline visual key */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-subtle bg-surface px-4 py-3 text-xs text-fg-2">
        <span className="font-medium text-fg">Processing states:</span>
        <div className="flex flex-wrap items-center gap-2">
          {(["uploaded", "extracting", "processing", "indexing", "ready", "failed"] as DocumentUiStatus[]).map((st) => (
            <DocumentStatusBadge key={st} status={st} />
          ))}
        </div>
      </div>

      <UploadDocumentDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        defaultCourseId={courseFilter !== "all" ? courseFilter : "unassigned"}
      />

      <DocumentDetailDialog
        document={selectedDoc}
        open={Boolean(selectedDoc)}
        onOpenChange={(o) => !o && setSelectedDoc(null)}
        courseId={selectedDoc ? courseMap[selectedDoc.id] : undefined}
        onAssignCourse={assignCourse}
        onRequestDelete={(doc) => {
          setSelectedDoc(null);
          setDeletingDoc(doc);
        }}
      />

      <DeleteDocumentDialog
        document={deletingDoc}
        open={Boolean(deletingDoc)}
        onOpenChange={(o) => !o && setDeletingDoc(null)}
      />
    </div>
  );
}

export function DocumentLibraryView() {
  return (
    <Suspense>
      <DocumentLibraryContent />
    </Suspense>
  );
}
