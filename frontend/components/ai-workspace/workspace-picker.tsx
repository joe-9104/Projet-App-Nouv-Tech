"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  DatabaseZap,
  FileText,
  Highlighter,
  Search,
  Sparkles,
  SplitSquareHorizontal,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { DocumentStatusBadge } from "@/components/documents/document-status";
import { PreviewBadge } from "@/components/preview";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { PageHeader, SectionHeader } from "@/components/ui/surface";
import { DEMO_DOCUMENT_META } from "@/features/ai/demo-document";
import { DEMO_DOCUMENT_ID } from "@/features/ai/workspace-types";
import {
  useDocuments,
  useIndexDocument,
  useUploadDocument,
} from "@/features/documents/use-documents";
import { ApiError } from "@/lib/api/errors";
import { cn, formatDate, timeAgo } from "@/lib/utils";
import type { BackendDocumentStatus } from "@/types/api";

type StatusFilter = "all" | BackendDocumentStatus;

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "ready", label: "Ready" },
  { value: "processing", label: "Processing" },
  { value: "error", label: "Failed" },
];

export function WorkspacePicker() {
  const router = useRouter();
  const docsQuery = useDocuments();
  const uploadMutation = useUploadDocument();
  const indexMutation = useIndexDocument();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [indexingId, setIndexingId] = useState<string | null>(null);

  const docs = docsQuery.data?.results ?? [];

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((doc) => {
      if (statusFilter !== "all") {
        if (statusFilter === "processing") {
          if (doc.status !== "processing" && doc.status !== "pending") return false;
        } else if (doc.status !== statusFilter) {
          return false;
        }
      }
      if (q && !doc.original_filename.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [docs, search, statusFilter]);

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      toast.error("Please choose a PDF file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("PDF must be 10 MB or smaller.");
      return;
    }

    setUploadPct(0);
    uploadMutation.mutate(
      {
        file,
        onProgress: (f) => setUploadPct(Math.round(f * 100)),
      },
      {
        onSuccess: (doc) => {
          setUploadPct(null);
          toast.success(`Uploaded ${doc.original_filename}`);
          router.push(`/workspace/${doc.id}`);
        },
        onError: (err) => {
          setUploadPct(null);
          const msg = err instanceof ApiError ? err.message : "Upload failed.";
          toast.error(msg);
        },
      },
    );
  };

  const handleQuickIndex = (id: string) => {
    setIndexingId(id);
    indexMutation.mutate(id, {
      onSuccess: (res) => {
        setIndexingId(null);
        toast.success(`Indexed ${res.chunk_count} searchable passages`);
      },
      onError: (err) => {
        setIndexingId(null);
        const msg = err instanceof ApiError ? err.message : "Could not index document.";
        toast.error(msg);
      },
    });
  };

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(e) => {
          handleFileSelected(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <PageHeader
        eyebrow="AI Study Workspace"
        title="Read deeply, ask with citations"
        description="Open any uploaded PDF in a split-screen workspace with selectable text, outline navigation, saved highlights, and grounded semantic passage retrieval."
        actions={
          <>
            <Button variant="secondary" size="md" asChild>
              <Link href="/documents">
                <BookOpen className="size-4" />
                Document Library
              </Link>
            </Button>
            <Button
              variant="gold"
              size="md"
              loading={uploadMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="size-4" />
              {uploadPct !== null ? `Uploading ${uploadPct}%…` : "Upload PDF"}
            </Button>
          </>
        }
      />

      {/* Prominent Interactive Demo Workspace Banner */}
      <section
        aria-label="Interactive demo workspace"
        className="overflow-hidden rounded-xl border border-gold-line/80 bg-surface shadow-xs"
      >
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-ink px-2 py-0.5 font-mono text-[11px] font-semibold text-gold">
                {DEMO_DOCUMENT_META.courseCode}
              </span>
              <PreviewBadge feature="aiChat" />
              <span className="font-mono text-[11px] text-fg-3">
                {DEMO_DOCUMENT_META.totalPages} pages · Interactive tour
              </span>
            </div>

            <div>
              <h2 className="text-[17px] font-semibold leading-6 tracking-[-0.02em] text-fg sm:text-[19px]">
                {DEMO_DOCUMENT_META.title}
              </h2>
              <p className="mt-1 max-w-2xl text-[13.5px] leading-5.5 text-fg-2">
                Explore the full split-screen study experience right away—complete with clickable{" "}
                <span className="font-mono text-xs text-gold-ink">Source: §3.2 · Page 12</span>{" "}
                citations, floating text-selection actions, academic figures, and persistent highlights.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-fg-2">
              <span className="inline-flex items-center gap-1.5">
                <SplitSquareHorizontal className="size-3.5 text-champagne" aria-hidden />
                Resizable split view
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Highlighter className="size-3.5 text-champagne" aria-hidden />
                Select-to-explain toolbar
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-champagne" aria-hidden />
                Citation jump pulse
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button variant="primary" size="lg" asChild>
              <Link href={`/workspace/${DEMO_DOCUMENT_ID}`}>
                Open Demo Workspace
                <ArrowRight className="size-4 text-gold" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Real Uploaded PDFs Section */}
      <section aria-label="Your documents" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeader
            eyebrow="Your Library"
            title={`Uploaded PDFs${docs.length > 0 ? ` (${docs.length})` : ""}`}
            description="Live documents stored on your account. Ready PDFs can be indexed for semantic RAG passage retrieval."
          />

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-fg-3" aria-hidden />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by filename…"
                aria-label="Filter uploaded PDFs"
                className="h-8 w-52 rounded-md border border-line bg-surface pl-8 pr-2.5 text-xs text-fg placeholder:text-fg-3 focus:border-champagne focus:outline-none"
              />
            </div>

            <div
              role="group"
              aria-label="Filter by processing status"
              className="inline-flex rounded-md border border-line bg-surface p-0.5"
            >
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setStatusFilter(f.value)}
                  className={cn(
                    "h-7 rounded px-2.5 text-xs font-medium transition-colors",
                    statusFilter === f.value
                      ? "bg-ink text-white"
                      : "text-fg-2 hover:text-fg",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table / States */}
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
          {docsQuery.isLoading ? (
            <div className="divide-y divide-line-subtle p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-8 rounded-md" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-56" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                  </div>
                  <Skeleton className="h-7 w-28 rounded-md" />
                </div>
              ))}
            </div>
          ) : docsQuery.isError ? (
            <ErrorState
              title="Could not load your documents"
              description={
                docsQuery.error instanceof ApiError
                  ? docsQuery.error.message
                  : "Check your connection to the backend server."
              }
              onRetry={() => void docsQuery.refetch()}
            />
          ) : docs.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No PDFs uploaded yet"
              description="Upload a lecture deck, paper, or textbook chapter (up to 10 MB) to open it in the AI Study Workspace, or explore the CS 229 demo above."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button variant="gold" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="size-4" />
                    Upload your first PDF
                  </Button>
                  <Button variant="secondary" asChild>
                    <Link href={`/workspace/${DEMO_DOCUMENT_ID}`}>Try CS 229 Demo</Link>
                  </Button>
                </div>
              }
            />
          ) : filteredDocs.length === 0 ? (
            <EmptyState
              compact
              icon={Search}
              title="No matching documents"
              description="Try clearing your search query or switching the status filter."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                  }}
                >
                  Reset filters
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-line-subtle">
              <div className="hidden grid-cols-[minmax(0,1fr)_130px_140px_210px] items-center gap-4 border-b border-line bg-canvas/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-3 md:grid">
                <span>Document</span>
                <span>Status</span>
                <span>Uploaded</span>
                <span className="text-right">Actions</span>
              </div>

              {filteredDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="grid grid-cols-1 items-center gap-3 px-4 py-3 transition-colors hover:bg-canvas/60 md:grid-cols-[minmax(0,1fr)_130px_140px_210px] md:gap-4"
                >
                  <Link
                    href={`/workspace/${doc.id}`}
                    className="group flex min-w-0 items-center gap-3"
                  >
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-fg-2 transition-colors group-hover:border-gold-line group-hover:bg-gold-tint group-hover:text-gold-ink">
                      <FileText className="size-4" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-medium text-fg group-hover:text-gold-ink">
                        {doc.original_filename}
                      </p>
                      <p className="font-mono text-[11px] text-fg-3 md:hidden">
                        {formatDate(doc.created_at)} · {timeAgo(doc.created_at)}
                      </p>
                    </div>
                  </Link>

                  <div>
                    <DocumentStatusBadge status={doc.status} />
                  </div>

                  <div className="hidden font-mono text-xs text-fg-2 md:block" title={formatDate(doc.created_at)}>
                    {timeAgo(doc.created_at)}
                  </div>

                  <div className="flex items-center justify-end gap-1.5">
                    {doc.status === "ready" && (
                      <Button
                        size="xs"
                        variant="ghost"
                        loading={indexingId === doc.id && indexMutation.isPending}
                        onClick={() => handleQuickIndex(doc.id)}
                      >
                        <DatabaseZap className="size-3.5 text-champagne" />
                        Index
                      </Button>
                    )}
                    <Button size="xs" variant="secondary" asChild>
                      <Link href={`/workspace/${doc.id}`}>
                        Open
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
