"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Check,
  ChevronDown,
  DatabaseZap,
  Download,
  FileText,
  GripVertical,
  ListChecks,
  Sparkles,
  Upload,
} from "lucide-react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { toast } from "sonner";
import { DocumentStatusBadge } from "@/components/documents/document-status";
import { PreviewBadge } from "@/components/preview";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { Tooltip } from "@/components/ui/tooltip";
import { DEMO_DOCUMENT_META } from "@/features/ai/demo-document";
import { useDocumentHighlights } from "@/features/ai/use-workspace-storage";
import {
  DEMO_DOCUMENT_ID,
  isDemoDocument,
  type DocumentHighlight,
  type PdfViewerHandle,
  type QuickActionKind,
  type TextSelectionPayload,
} from "@/features/ai/workspace-types";
import { documentsApi } from "@/features/documents/documents.api";
import { useSavedSummaries } from "@/features/summaries/use-saved-summaries";
import { SavedSummariesDrawer } from "./saved-summaries-drawer";
import { useDocument, useDocuments, useIndexDocument } from "@/features/documents/use-documents";
import { ApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { AiTutorPanel, type PendingTutorAction } from "./ai-tutor-panel";
import { DemoDocumentViewer } from "./demo-document-viewer";

const PdfViewer = dynamic(
  () => import("./pdf-viewer").then((m) => m.PdfViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full flex-col items-center justify-center bg-[#ECECE8] p-8">
        <div className="w-full max-w-[640px] rounded-[4px] bg-surface p-8 shadow-sm ring-1 ring-black/6">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="mt-4 h-7 w-3/4" />
          <div className="mt-8 space-y-3">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-11/12" />
            <Skeleton className="h-3.5 w-4/5" />
          </div>
        </div>
      </div>
    ),
  },
);

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return isDesktop;
}

export function StudyWorkspaceShell({ documentId }: { documentId: string }) {
  const router = useRouter();
  const isDemo = isDemoDocument(documentId);
  const isDesktop = useIsDesktop();

  const docQuery = useDocument(isDemo ? undefined : documentId);
  const docsListQuery = useDocuments();
  const indexMutation = useIndexDocument();

  const { highlights, addHighlight, removeHighlight } = useDocumentHighlights(documentId);

  const viewerRef = useRef<PdfViewerHandle | null>(null);
  const [currentPage, setCurrentPage] = useState(isDemo ? 12 : 1);
  const [totalPages, setTotalPages] = useState(isDemo ? DEMO_DOCUMENT_META.totalPages : 0);
  const [mobileTab, setMobileTab] = useState<"document" | "tutor">("document");

  const [quotedPassage, setQuotedPassage] = useState<{ text: string; pageNumber: number } | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingTutorAction | null>(null);
  const [summariesOpen, setSummariesOpen] = useState(false);
  const { summaries } = useSavedSummaries();

  const realDoc = docQuery.data;
  const documentTitle = isDemo
    ? DEMO_DOCUMENT_META.title
    : realDoc?.original_filename ?? "Loading document…";

  const handlePageChange = useCallback((page: number, total: number) => {
    setCurrentPage(page);
    if (total > 0) setTotalPages(total);
  }, []);

  const handleCiteClick = useCallback(
    (pageNumber: number, snippet?: string) => {
      if (!isDesktop) {
        setMobileTab("document");
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            viewerRef.current?.jumpToPage(pageNumber, snippet);
          });
        });
        return;
      }
      viewerRef.current?.jumpToPage(pageNumber, snippet);
    },
    [isDesktop],
  );

  const handleSelectionAction = useCallback(
    (kind: QuickActionKind, payload: TextSelectionPayload) => {
      setQuotedPassage({ text: payload.text, pageNumber: payload.pageNumber });
      setPendingAction({
        kind,
        text: payload.text,
        pageNumber: payload.pageNumber,
        token: Date.now(),
      });
      if (!isDesktop) {
        setMobileTab("tutor");
      }
    },
    [isDesktop],
  );

  const handleAskHighlight = useCallback(
    (hl: DocumentHighlight) => {
      setQuotedPassage({ text: hl.text, pageNumber: hl.pageNumber });
      setPendingAction({
        kind: "explain",
        text: hl.text,
        pageNumber: hl.pageNumber,
        token: Date.now(),
      });
      if (!isDesktop) {
        setMobileTab("tutor");
      }
    },
    [isDesktop],
  );

  const handleIndexDocument = useCallback(() => {
    if (isDemo || !realDoc) return;
    indexMutation.mutate(realDoc.id, {
      onSuccess: (res) => {
        toast.success(`Indexed ${res.chunk_count} searchable passages`);
      },
      onError: (err) => {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Could not index document. Make sure extraction has finished.";
        toast.error(msg);
      },
    });
  }, [indexMutation, isDemo, realDoc]);

  const realDocs = docsListQuery.data?.results ?? [];

  // Handle missing/failed real document fetch cleanly
  if (!isDemo && docQuery.isError) {
    const errMessage =
      docQuery.error instanceof ApiError
        ? docQuery.error.message
        : "This document could not be loaded or does not exist.";
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="w-full max-w-md rounded-xl border border-line bg-surface shadow-xs">
          <ErrorState
            title="Document unavailable"
            description={errMessage}
            onRetry={() => void docQuery.refetch()}
          />
          <div className="flex justify-center border-t border-line-subtle px-6 py-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/workspace">
                <ArrowLeft className="size-4" />
                Back to Workspaces
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const viewerNode = isDemo ? (
    <DemoDocumentViewer
      viewerRef={viewerRef}
      highlights={highlights}
      onAddHighlight={addHighlight}
      onRemoveHighlight={removeHighlight}
      onSelectionAction={handleSelectionAction}
      onAskHighlight={handleAskHighlight}
      onPageChange={handlePageChange}
    />
  ) : (
    <PdfViewer
      documentId={documentId}
      filename={documentTitle}
      viewerRef={viewerRef}
      highlights={highlights}
      onAddHighlight={addHighlight}
      onRemoveHighlight={removeHighlight}
      onSelectionAction={handleSelectionAction}
      onAskHighlight={handleAskHighlight}
      onPageChange={handlePageChange}
    />
  );

  const tutorNode = (
    <AiTutorPanel
      documentId={documentId}
      documentTitle={documentTitle}
      totalPages={totalPages}
      currentPage={currentPage}
      documentStatus={realDoc?.status}
      isIndexing={indexMutation.isPending}
      onIndexDocument={isDemo ? undefined : handleIndexDocument}
      quotedPassage={quotedPassage}
      onClearQuote={() => setQuotedPassage(null)}
      pendingAction={pendingAction}
      onConsumePendingAction={() => setPendingAction(null)}
      onCiteClick={handleCiteClick}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-canvas">
      {/* Workspace Header Strip */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-3 sm:px-4">
        {/* Left: Back breadcrumb + Document Switcher + Status */}
        <div className="flex min-w-0 items-center gap-2">
          <Tooltip content="All workspaces">
            <Link
              href="/workspace"
              aria-label="Back to workspaces"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <ArrowLeft className="size-4" />
            </Link>
          </Tooltip>

          <span className="hidden h-4 w-px bg-line sm:block" aria-hidden />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex min-w-0 max-w-[200px] items-center gap-1.5 rounded-md px-2 py-1 text-left transition-colors hover:bg-surface-2 sm:max-w-[320px] md:max-w-[380px]"
              >
                <FileText className="size-3.5 shrink-0 text-champagne" aria-hidden />
                <span className="truncate text-[13px] font-semibold text-fg">
                  {documentTitle}
                </span>
                <ChevronDown className="size-3.5 shrink-0 text-fg-3" aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-80 max-w-[calc(100vw-2rem)]">
              <DropdownMenuLabel>Interactive Preview</DropdownMenuLabel>
              <DropdownMenuItem
                onSelect={() => router.push(`/workspace/${DEMO_DOCUMENT_ID}`)}
                className="justify-between"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Sparkles className="size-3.5 shrink-0 !text-champagne" />
                  <span className="truncate font-medium">CS 229 · Backpropagation</span>
                </span>
                {isDemo && <Check className="size-3.5 shrink-0 !text-gold-ink" />}
              </DropdownMenuItem>

              <DropdownMenuSeparator />
              <DropdownMenuLabel>Your Uploaded PDFs ({realDocs.length})</DropdownMenuLabel>

              {realDocs.length === 0 ? (
                <div className="px-2.5 py-2 text-xs text-fg-3">
                  No uploaded PDFs yet.
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto">
                  {realDocs.map((doc) => (
                    <DropdownMenuItem
                      key={doc.id}
                      onSelect={() => router.push(`/workspace/${doc.id}`)}
                      className="justify-between"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <FileText className="size-3.5 shrink-0" />
                        <span className="truncate">{doc.original_filename}</span>
                      </span>
                      {doc.id === documentId && (
                        <Check className="size-3.5 shrink-0 !text-gold-ink" />
                      )}
                    </DropdownMenuItem>
                  ))}
                </div>
              )}

              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => router.push("/workspace")}>
                <BookOpen className="size-3.5" />
                Browse all workspaces
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="hidden shrink-0 items-center sm:flex">
            {isDemo ? (
              <PreviewBadge feature="aiChat" />
            ) : realDoc ? (
              <DocumentStatusBadge status={realDoc.status} />
            ) : (
              <Skeleton className="h-5 w-16 rounded-full" />
            )}
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!isDemo && realDoc && (
            <>
              <Tooltip
                content={
                  realDoc.status === "ready"
                    ? "Index extracted text for semantic RAG search"
                    : "Wait until extraction reaches Ready before indexing"
                }
              >
                <Button
                  size="xs"
                  variant="secondary"
                  loading={indexMutation.isPending}
                  disabled={realDoc.status !== "ready"}
                  onClick={handleIndexDocument}
                >
                  <DatabaseZap className="size-3.5 text-champagne" />
                  <span className="hidden sm:inline">Index</span>
                </Button>
              </Tooltip>

              <Tooltip content="Download original PDF">
                <Button size="icon-xs" variant="ghost" asChild>
                  <a
                    href={documentsApi.fileUrl(realDoc.id)}
                    download={realDoc.original_filename}
                    aria-label="Download PDF"
                  >
                    <Download className="size-3.5" />
                  </a>
                </Button>
              </Tooltip>
            </>
          )}

          {isDemo && (
            <Button size="xs" variant="secondary" asChild className="hidden sm:inline-flex">
              <Link href="/documents">
                <Upload className="size-3.5" />
                Upload PDF
              </Link>
            </Button>
          )}

          <Button
            size="xs"
            variant="secondary"
            onClick={() => setSummariesOpen(true)}
          >
            <BookMarked className="size-3.5 text-champagne" />
            <span className="hidden md:inline">Summaries</span>
            {summaries.length > 0 && (
              <span className="rounded-full bg-gold-tint px-1.5 font-mono text-[10px] text-gold-ink">
                {summaries.length}
              </span>
            )}
          </Button>

          <Button size="xs" variant="gold" asChild>
            <Link href={`/quizzes?doc=${encodeURIComponent(documentId)}`}>
              <ListChecks className="size-3.5" />
              <span className="hidden md:inline">Quiz This Document</span>
              <span className="md:hidden">Quiz</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* Desktop >=1024px: Resizable Split Pane */}
      {isDesktop ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Group orientation="horizontal" className="h-full w-full">
            <Panel id="document-pane" defaultSize="58%" minSize="35%">
              <div className="h-full min-h-0 w-full overflow-hidden">{viewerNode}</div>
            </Panel>

            <Separator
              aria-label="Resize document and AI tutor panes"
              className="group relative flex w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-line-subtle transition-colors hover:bg-gold/45 data-[separator=active]:bg-gold focus-visible:outline-none"
            >
              <span className="flex h-8 w-3.5 items-center justify-center rounded-full border border-line bg-surface text-fg-3 opacity-80 shadow-xs transition-all group-hover:border-gold-line group-hover:text-gold-ink group-hover:opacity-100">
                <GripVertical className="size-3" aria-hidden />
              </span>
            </Separator>

            <Panel id="tutor-pane" defaultSize="42%" minSize="28%">
              <div className="h-full min-h-0 w-full overflow-hidden">{tutorNode}</div>
            </Panel>
          </Group>
        </div>
      ) : (
        /* Mobile/Tablet <1024px: Segmented tabs keeping both panes mounted */
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-3 py-1.5">
            <div
              role="tablist"
              aria-label="Workspace panels"
              className="grid w-full grid-cols-2 rounded-lg bg-surface-2 p-0.5"
            >
              <button
                role="tab"
                type="button"
                aria-selected={mobileTab === "document"}
                onClick={() => setMobileTab("document")}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-all",
                  mobileTab === "document"
                    ? "bg-surface text-fg shadow-xs"
                    : "text-fg-2 hover:text-fg",
                )}
              >
                <FileText className="size-3.5" aria-hidden />
                Document
                {totalPages > 0 && (
                  <span className="font-mono text-[10px] tabular text-fg-3">
                    p.{currentPage}
                  </span>
                )}
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={mobileTab === "tutor"}
                onClick={() => setMobileTab("tutor")}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-all",
                  mobileTab === "tutor"
                    ? "bg-surface text-fg shadow-xs"
                    : "text-fg-2 hover:text-fg",
                )}
              >
                <Sparkles className="size-3.5 text-champagne" aria-hidden />
                AI Tutor
              </button>
            </div>
          </div>

          <div className="relative min-h-0 flex-1 overflow-hidden">
            <div
              className={cn("h-full min-h-0 w-full", mobileTab !== "document" && "hidden")}
              aria-hidden={mobileTab !== "document"}
            >
              {viewerNode}
            </div>
            <div
              className={cn("h-full min-h-0 w-full", mobileTab !== "tutor" && "hidden")}
              aria-hidden={mobileTab !== "tutor"}
            >
              {tutorNode}
            </div>
          </div>
        </div>
      )}
      <SavedSummariesDrawer
        open={summariesOpen}
        onOpenChange={setSummariesOpen}
        currentDocumentId={documentId}
      />
    </div>
  );
}
