"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Maximize2,
  Minus,
  PanelLeft,
  Plus,
  Search,
  X,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { documentsApi } from "@/features/documents/documents.api";
import type {
  DocumentHighlight,
  OutlineEntry,
  PdfSearchMatch,
  PdfViewerHandle,
  QuickActionKind,
  TextSelectionPayload,
} from "@/features/ai/workspace-types";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { Tooltip } from "@/components/ui/tooltip";
import { clamp, cn } from "@/lib/utils";
import {
  extractAllPagesText,
  loadPdfJs,
  resolvePdfOutline,
  type PdfJsModule,
} from "./pdf-engine";
import { PdfPageSheet } from "./pdf-page-sheet";
import { SelectionToolbar } from "./selection-toolbar";
import { ViewerOutlineRail, type RailTab } from "./viewer-outline-rail";

interface PdfViewerProps {
  documentId: string;
  filename: string;
  viewerRef?: RefObject<PdfViewerHandle | null>;
  highlights: DocumentHighlight[];
  onAddHighlight: (input: { pageNumber: number; text: string; sectionTitle?: string | null }) => void;
  onRemoveHighlight: (id: string) => void;
  onSelectionAction: (kind: QuickActionKind, payload: TextSelectionPayload) => void;
  onAskHighlight: (hl: DocumentHighlight) => void;
  onPageChange?: (page: number, totalPages: number) => void;
}

const MIN_SCALE = 0.6;
const MAX_SCALE = 2.2;
const ZOOM_STEP = 0.15;

export function PdfViewer({
  documentId,
  filename,
  viewerRef,
  highlights,
  onAddHighlight,
  onRemoveHighlight,
  onSelectionAction,
  onAskHighlight,
  onPageChange,
}: PdfViewerProps) {
  const [pdfjs, setPdfjs] = useState<PdfJsModule | null>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [baseSize, setBaseSize] = useState({ width: 612, height: 792 });
  const [outline, setOutline] = useState<OutlineEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [zoomMode, setZoomMode] = useState<"fit" | "manual">("fit");
  const [scale, setScale] = useState(1);

  const [railOpen, setRailOpen] = useState(false);
  const [railTab, setRailTab] = useState<RailTab>("outline");

  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [pageTextMap, setPageTextMap] = useState<Map<number, string>>(new Map());
  const [isExtractingText, setIsExtractingText] = useState(false);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const findInputRef = useRef<HTMLInputElement | null>(null);

  const [pulsed, setPulsed] = useState<{ page: number; snippet?: string } | null>(null);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selection, setSelection] = useState<TextSelectionPayload | null>(null);
  const [viewportWidth, setViewportWidth] = useState(720);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [scrollRootEl, setScrollRootEl] = useState<HTMLDivElement | null>(null);
  const setScrollContainer = useCallback((el: HTMLDivElement | null) => {
    scrollContainerRef.current = el;
    setScrollRootEl(el);
  }, []);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sheetMapRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const ratioMapRef = useRef<Map<number, number>>(new Map());

  const registerSheetEl = useCallback((pageNumber: number, el: HTMLDivElement | null) => {
    if (el) sheetMapRef.current.set(pageNumber, el);
    else sheetMapRef.current.delete(pageNumber);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let activeTask: { destroy: () => Promise<void> } | null = null;

    setLoading(true);
    setError(null);
    setPdf(null);
    setNumPages(0);
    setOutline([]);
    setPageTextMap(new Map());
    setCurrentPage(1);
    setPageInput("1");

    const load = async () => {
      try {
        const [mod, buffer] = await Promise.all([
          loadPdfJs(),
          documentsApi.fileBytes(documentId, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        const loadingTask = mod.getDocument({ data: new Uint8Array(buffer) });
        activeTask = loadingTask;
        const doc = await loadingTask.promise;
        if (controller.signal.aborted) {
          await loadingTask.destroy();
          return;
        }

        const firstPage = await doc.getPage(1);
        const vp = firstPage.getViewport({ scale: 1 });
        if (controller.signal.aborted) return;

        setPdfjs(mod);
        setPdf(doc);
        setNumPages(doc.numPages);
        setBaseSize({ width: vp.width, height: vp.height });
        onPageChange?.(1, doc.numPages);
        setLoading(false);

        const extractedOutline = await resolvePdfOutline(doc);
        if (!controller.signal.aborted) {
          setOutline(extractedOutline);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof Error && err.message
            ? err.message
            : "Could not load this PDF document.";
        setError(msg);
        setLoading(false);
      }
    };

    void load();

    return () => {
      controller.abort();
      if (activeTask) {
        void activeTask.destroy();
      }
    };
  }, [documentId, reloadToken]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const recompute = () => {
      const width = el.clientWidth;
      setViewportWidth(width);
      if (zoomMode === "fit" && width > 80 && baseSize.width > 0) {
        const available = Math.max(240, width - 48);
        const nextScale = clamp(available / baseSize.width, MIN_SCALE, 1.65);
        setScale(Number(nextScale.toFixed(3)));
      }
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [zoomMode, baseSize.width, railOpen]);

  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root || numPages === 0) return;

    ratioMapRef.current.clear();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const p = Number((entry.target as HTMLElement).dataset.pdfPage);
          if (!Number.isNaN(p)) {
            ratioMapRef.current.set(p, entry.intersectionRatio);
          }
        }
        let bestPage = currentPage;
        let bestRatio = -1;
        for (const [page, ratio] of ratioMapRef.current.entries()) {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestPage = page;
          }
        }
        if (bestRatio > 0.05) {
          setCurrentPage((prev) => {
            if (prev !== bestPage) {
              setPageInput(String(bestPage));
              onPageChange?.(bestPage, numPages);
            }
            return bestPage;
          });
        }
      },
      {
        root,
        threshold: [0, 0.15, 0.35, 0.6, 0.85],
      },
    );

    const frame = requestAnimationFrame(() => {
      for (const el of sheetMapRef.current.values()) {
        observer.observe(el);
      }
    });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [numPages, pdf]);

  const jumpToPage = useCallback(
    (pageNumber: number, snippet?: string) => {
      const safePage = clamp(Math.round(pageNumber), 1, Math.max(1, numPages));
      setCurrentPage(safePage);
      setPageInput(String(safePage));
      onPageChange?.(safePage, numPages);

      const sheetEl = sheetMapRef.current.get(safePage);
      if (sheetEl) {
        sheetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }

      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      setPulsed({ page: safePage, snippet });
      pulseTimerRef.current = setTimeout(() => {
        setPulsed(null);
      }, 2600);
    },
    [numPages, onPageChange],
  );

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!viewerRef) return;
    viewerRef.current = {
      jumpToPage,
      getCurrentPage: () => currentPage,
      getTotalPages: () => numPages,
    };
    return () => {
      if (viewerRef) viewerRef.current = null;
    };
  }, [viewerRef, jumpToPage, currentPage, numPages]);

  useEffect(() => {
    if (!findOpen || !pdf || pageTextMap.size >= pdf.numPages) return;
    const controller = new AbortController();
    setIsExtractingText(true);
    void extractAllPagesText(pdf, controller.signal, (partial) => {
      if (!controller.signal.aborted) {
        setPageTextMap(partial);
      }
    }).finally(() => {
      if (!controller.signal.aborted) {
        setIsExtractingText(false);
      }
    });
    return () => controller.abort();
  }, [findOpen, pdf, pageTextMap.size]);

  const searchMatches = useMemo<PdfSearchMatch[]>(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const results: PdfSearchMatch[] = [];
    for (let p = 1; p <= numPages; p++) {
      const text = pageTextMap.get(p);
      if (!text) continue;
      const lower = text.toLowerCase();
      let idx = lower.indexOf(q);
      let countOnPage = 0;
      while (idx !== -1 && results.length < 250) {
        const start = Math.max(0, idx - 30);
        const end = Math.min(text.length, idx + q.length + 50);
        results.push({
          id: `m-${p}-${countOnPage}`,
          pageNumber: p,
          matchIndexOnPage: countOnPage,
          snippet: text.slice(start, end),
        });
        countOnPage++;
        idx = lower.indexOf(q, idx + q.length);
      }
    }
    return results;
  }, [findQuery, numPages, pageTextMap]);

  useEffect(() => {
    setActiveMatchIdx(0);
    if (searchMatches.length > 0) {
      jumpToPage(searchMatches[0].pageNumber, findQuery);
    }
  }, [findQuery, searchMatches.length]);

  const stepSearchMatch = (delta: 1 | -1) => {
    if (searchMatches.length === 0) return;
    const next = (activeMatchIdx + delta + searchMatches.length) % searchMatches.length;
    setActiveMatchIdx(next);
    jumpToPage(searchMatches[next].pageNumber, findQuery);
  };

  const captureSelection = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      setSelection(null);
      return;
    }

    const text = sel.toString().replace(/\s+/g, " ").trim();
    if (text.length < 3) {
      setSelection(null);
      return;
    }

    const range = sel.getRangeAt(0);
    const anchorNode = range.commonAncestorContainer;
    const anchorEl = anchorNode instanceof HTMLElement ? anchorNode : anchorNode.parentElement;
    if (!anchorEl || !stage.contains(anchorEl)) {
      setSelection(null);
      return;
    }

    const pageEl = anchorEl.closest<HTMLElement>("[data-pdf-page]");
    const pageNumber = pageEl ? Number(pageEl.dataset.pdfPage) || currentPage : currentPage;

    const rangeRect = range.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();

    setSelection({
      text: text.slice(0, 1200),
      pageNumber,
      rect: {
        top: rangeRect.top - stageRect.top,
        left: rangeRect.left - stageRect.left,
        width: rangeRect.width,
        height: rangeRect.height,
      },
    });
  }, [currentPage]);

  useEffect(() => {
    const clearOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelection(null);
        if (findOpen) setFindOpen(false);
      }
    };
    window.addEventListener("keydown", clearOnEscape);
    return () => window.removeEventListener("keydown", clearOnEscape);
  }, [findOpen]);

  const highlightCountByPage = useMemo(() => {
    const map = new Map<number, number>();
    for (const h of highlights) {
      map.set(h.pageNumber, (map.get(h.pageNumber) ?? 0) + 1);
    }
    return map;
  }, [highlights]);

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) {
      jumpToPage(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const handleToolbarAction = (kind: QuickActionKind, payload: TextSelectionPayload) => {
    onSelectionAction(kind, payload);
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleToolbarHighlight = (payload: TextSelectionPayload) => {
    onAddHighlight({
      pageNumber: payload.pageNumber,
      text: payload.text,
    });
    toast.success(`Saved highlight on Page ${payload.pageNumber}`);
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const pageNumbers = useMemo(
    () => Array.from({ length: numPages }, (_, i) => i + 1),
    [numPages],
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#ECECE8]">
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-2.5">
        <div className="flex items-center gap-1">
          <Tooltip content={railOpen ? "Hide outline & highlights" : "Show outline & highlights"}>
            <button
              type="button"
              onClick={() => setRailOpen((v) => !v)}
              aria-label="Toggle document outline"
              aria-pressed={railOpen}
              className={cn(
                "relative inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors",
                railOpen ? "bg-surface-2 text-fg" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
              )}
            >
              <PanelLeft className="size-3.5" aria-hidden />
              <span className="hidden sm:inline">Outline</span>
              {highlights.length > 0 && (
                <span className="size-1.5 rounded-full bg-gold" aria-hidden />
              )}
            </button>
          </Tooltip>

          <span className="mx-1 h-4 w-px bg-line" aria-hidden />

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={currentPage <= 1 || numPages === 0}
              onClick={() => jumpToPage(currentPage - 1)}
              aria-label="Previous page"
              className="inline-flex size-7 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-40"
            >
              <ChevronLeft className="size-3.5" />
            </button>

            <form onSubmit={handlePageSubmit} className="flex items-center gap-1">
              <input
                type="text"
                inputMode="numeric"
                aria-label="Current page number"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => {
                  const parsed = Number.parseInt(pageInput, 10);
                  if (!Number.isNaN(parsed) && parsed !== currentPage) jumpToPage(parsed);
                  else setPageInput(String(currentPage));
                }}
                disabled={numPages === 0}
                className="h-6 w-10 rounded border border-line bg-canvas text-center font-mono text-xs tabular text-fg focus:border-champagne focus:bg-surface focus:outline-none disabled:opacity-50"
              />
              <span className="font-mono text-[11px] tabular text-fg-3">/ {numPages || "—"}</span>
            </form>

            <button
              type="button"
              disabled={currentPage >= numPages || numPages === 0}
              onClick={() => jumpToPage(currentPage + 1)}
              aria-label="Next page"
              className="inline-flex size-7 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-40"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <div className="flex items-center rounded-md border border-line bg-canvas/70 p-0.5">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => {
                setZoomMode("manual");
                setScale((s) => Number(clamp(s - ZOOM_STEP, MIN_SCALE, MAX_SCALE).toFixed(2)));
              }}
              className="inline-flex size-6 items-center justify-center rounded text-fg-2 transition-colors hover:bg-surface hover:text-fg"
            >
              <Minus className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => setZoomMode("fit")}
              title="Reset to fit width"
              className="inline-flex h-6 min-w-12 items-center justify-center rounded px-1.5 font-mono text-[11px] tabular text-fg transition-colors hover:bg-surface"
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => {
                setZoomMode("manual");
                setScale((s) => Number(clamp(s + ZOOM_STEP, MIN_SCALE, MAX_SCALE).toFixed(2)));
              }}
              className="inline-flex size-6 items-center justify-center rounded text-fg-2 transition-colors hover:bg-surface hover:text-fg"
            >
              <Plus className="size-3" />
            </button>
          </div>

          <Tooltip content="Fit width">
            <button
              type="button"
              onClick={() => setZoomMode("fit")}
              aria-label="Fit width"
              aria-pressed={zoomMode === "fit"}
              className={cn(
                "hidden size-7 items-center justify-center rounded-md transition-colors sm:inline-flex",
                zoomMode === "fit" ? "bg-surface-2 text-fg" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
              )}
            >
              <Maximize2 className="size-3.5" />
            </button>
          </Tooltip>

          <Tooltip content="Find in PDF">
            <button
              type="button"
              onClick={() => {
                setFindOpen((v) => {
                  const next = !v;
                  if (next) setTimeout(() => findInputRef.current?.focus(), 40);
                  return next;
                });
              }}
              aria-label="Find in PDF"
              aria-pressed={findOpen}
              className={cn(
                "inline-flex size-7 items-center justify-center rounded-md transition-colors",
                findOpen ? "bg-gold-tint text-gold-ink" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
              )}
            >
              <Search className="size-3.5" />
            </button>
          </Tooltip>
        </div>
      </div>

      {findOpen && (
        <div className="flex shrink-0 items-center gap-2 border-b border-line bg-surface px-3 py-1.5">
          <Search className="size-3.5 shrink-0 text-fg-3" aria-hidden />
          <input
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                stepSearchMatch(e.shiftKey ? -1 : 1);
              }
            }}
            placeholder={`Find in ${filename}…`}
            aria-label="Search text inside PDF"
            className="h-7 min-w-0 flex-1 bg-transparent text-xs text-fg placeholder:text-fg-3 focus:outline-none"
          />
          <span className="shrink-0 font-mono text-[11px] tabular text-fg-3">
            {isExtractingText
              ? "Scanning…"
              : findQuery.trim().length < 2
                ? "Type 2+ chars"
                : searchMatches.length > 0
                  ? `${activeMatchIdx + 1} / ${searchMatches.length}`
                  : "0 matches"}
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={searchMatches.length === 0}
              onClick={() => stepSearchMatch(-1)}
              aria-label="Previous match"
              className="inline-flex size-6 items-center justify-center rounded text-fg-2 hover:bg-surface-2 hover:text-fg disabled:opacity-40"
            >
              <ChevronUp className="size-3.5" />
            </button>
            <button
              type="button"
              disabled={searchMatches.length === 0}
              onClick={() => stepSearchMatch(1)}
              aria-label="Next match"
              className="inline-flex size-6 items-center justify-center rounded text-fg-2 hover:bg-surface-2 hover:text-fg disabled:opacity-40"
            >
              <ChevronDown className="size-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setFindOpen(false);
              setFindQuery("");
            }}
            aria-label="Close search bar"
            className="inline-flex size-6 items-center justify-center rounded text-fg-3 hover:bg-surface-2 hover:text-fg"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {railOpen && (
          <div className="z-20 h-full shrink-0 max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:shadow-lg">
            <ViewerOutlineRail
              outline={outline}
              totalPages={numPages}
              currentPage={currentPage}
              highlights={highlights}
              activeTab={railTab}
              onTabChange={setRailTab}
              onSelectPage={(page, snippet) => {
                jumpToPage(page, snippet);
              }}
              onAskHighlight={onAskHighlight}
              onRemoveHighlight={onRemoveHighlight}
              onClose={() => setRailOpen(false)}
            />
          </div>
        )}

        <div
          ref={setScrollContainer}
          onScroll={() => {
            if (selection) setSelection(null);
          }}
          className="relative min-h-0 flex-1 overflow-auto px-4 py-5 sm:px-6"
        >
          <div
            ref={stageRef}
            onMouseUp={captureSelection}
            onKeyUp={captureSelection}
            className="relative mx-auto flex min-h-full flex-col items-center gap-5"
          >
            <AnimatePresence>
              {selection && (
                <SelectionToolbar
                  selection={selection}
                  containerWidth={viewportWidth}
                  onAction={handleToolbarAction}
                  onHighlight={handleToolbarHighlight}
                />
              )}
            </AnimatePresence>

            {loading && (
              <div className="w-full max-w-[680px] space-y-5">
                <div className="rounded-[4px] bg-surface p-8 shadow-sm ring-1 ring-black/6">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="mt-4 h-7 w-4/5" />
                  <div className="mt-8 space-y-3">
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className="h-3.5 w-11/12" />
                    <Skeleton className="h-3.5 w-5/6" />
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className="h-3.5 w-3/4" />
                  </div>
                  <Skeleton className="mt-8 h-36 w-full" />
                </div>
              </div>
            )}

            {!loading && error && (
              <div className="my-auto w-full max-w-md rounded-xl border border-line bg-surface shadow-xs">
                <ErrorState
                  title="Could not render PDF"
                  description={error}
                  onRetry={() => setReloadToken((n) => n + 1)}
                />
              </div>
            )}

            {!loading && !error && pdf && pdfjs && (
              <>
                {pageNumbers.map((pageNumber) => (
                  <PdfPageSheet
                    key={`${documentId}-p-${pageNumber}`}
                    pdf={pdf}
                    pdfjs={pdfjs}
                    pageNumber={pageNumber}
                    scale={scale}
                    baseWidth={baseSize.width}
                    baseHeight={baseSize.height}
                    scrollRoot={scrollRootEl}
                    searchQuery={findOpen ? findQuery : ""}
                    isPulsed={pulsed?.page === pageNumber}
                    pulseSnippet={pulsed?.page === pageNumber ? pulsed.snippet : undefined}
                    highlightCount={highlightCountByPage.get(pageNumber) ?? 0}
                    registerSheetEl={registerSheetEl}
                  />
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
