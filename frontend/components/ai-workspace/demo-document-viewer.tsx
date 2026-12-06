"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Minus,
  PanelLeft,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import {
  DEMO_DOCUMENT_META,
  DEMO_OUTLINE,
  DEMO_PAGES,
  type DemoAcademicPage,
} from "@/features/ai/demo-document";
import type {
  DocumentHighlight,
  PdfViewerHandle,
  QuickActionKind,
  TextSelectionPayload,
} from "@/features/ai/workspace-types";
import { Tooltip } from "@/components/ui/tooltip";
import { clamp, cn } from "@/lib/utils";
import { DemoAcademicFigure } from "./demo-figures";
import { SelectionToolbar } from "./selection-toolbar";
import { ViewerOutlineRail, type RailTab } from "./viewer-outline-rail";

interface DemoDocumentViewerProps {
  viewerRef?: RefObject<PdfViewerHandle | null>;
  highlights: DocumentHighlight[];
  onAddHighlight: (input: { pageNumber: number; text: string; sectionTitle?: string | null }) => void;
  onRemoveHighlight: (id: string) => void;
  onSelectionAction: (kind: QuickActionKind, payload: TextSelectionPayload) => void;
  onAskHighlight: (hl: DocumentHighlight) => void;
  onPageChange?: (page: number, totalPages: number) => void;
}

function renderHighlightedText(
  text: string,
  searchQuery: string,
  savedSnippets: string[],
  pulseSnippet?: string,
): ReactNode {
  const needles: Array<{ value: string; kind: "search" | "saved" | "pulse" }> = [];
  if (searchQuery.trim().length >= 2) {
    needles.push({ value: searchQuery.trim(), kind: "search" });
  }
  if (pulseSnippet && pulseSnippet.trim().length >= 8) {
    needles.push({ value: pulseSnippet.trim().slice(0, 90), kind: "pulse" });
  }
  for (const s of savedSnippets) {
    if (s.trim().length >= 6) {
      needles.push({ value: s.trim(), kind: "saved" });
    }
  }
  if (needles.length === 0) return text;

  const lower = text.toLowerCase();
  for (const needle of needles) {
    const idx = lower.indexOf(needle.value.toLowerCase());
    if (idx !== -1) {
      const before = text.slice(0, idx);
      const match = text.slice(idx, idx + needle.value.length);
      const after = text.slice(idx + needle.value.length);
      return (
        <>
          {before}
          <mark
            className={cn(
              "rounded-[3px] px-0.5 text-fg",
              needle.kind === "pulse"
                ? "bg-gold/55 ring-1 ring-gold"
                : needle.kind === "search"
                  ? "bg-gold/45"
                  : "bg-gold-tint ring-1 ring-gold-line/70",
            )}
          >
            {match}
          </mark>
          {after}
        </>
      );
    }
  }

  return text;
}

export function DemoDocumentViewer({
  viewerRef,
  highlights,
  onAddHighlight,
  onRemoveHighlight,
  onSelectionAction,
  onAskHighlight,
  onPageChange,
}: DemoDocumentViewerProps) {
  const totalPages = DEMO_PAGES.length;
  const [currentPage, setCurrentPage] = useState(12);
  const [pageInput, setPageInput] = useState("12");
  const [zoom, setZoom] = useState(1);

  const [railOpen, setRailOpen] = useState(true);
  const [railTab, setRailTab] = useState<RailTab>("outline");

  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const findInputRef = useRef<HTMLInputElement | null>(null);

  const [pulsed, setPulsed] = useState<{ page: number; snippet?: string } | null>(null);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selection, setSelection] = useState<TextSelectionPayload | null>(null);
  const [viewportWidth, setViewportWidth] = useState(720);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sheetMapRef = useRef<Map<number, HTMLElement>>(new Map());
  const ratioMapRef = useRef<Map<number, number>>(new Map());
  const initialScrolledRef = useRef(false);

  // Close outline by default on narrow viewports so reading area has room
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1180) {
      setRailOpen(false);
    }
  }, []);

  // Track viewport width for positioning SelectionToolbar
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewportWidth(el.clientWidth));
    setViewportWidth(el.clientWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Scroll initially to Page 12 (§3.2) so the seeded demo conversation matches the visible page
  useEffect(() => {
    if (initialScrolledRef.current) return;
    const frame = requestAnimationFrame(() => {
      const p12 = sheetMapRef.current.get(12);
      if (p12) {
        p12.scrollIntoView({ behavior: "auto", block: "start" });
        initialScrolledRef.current = true;
      }
      onPageChange?.(12, totalPages);
    });
    return () => cancelAnimationFrame(frame);
  }, [onPageChange, totalPages]);

  // Track visible page via IntersectionObserver
  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root) return;

    ratioMapRef.current.clear();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const p = Number((entry.target as HTMLElement).dataset.demoPage);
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
        if (bestRatio > 0.08) {
          setCurrentPage((prev) => {
            if (prev !== bestPage) {
              setPageInput(String(bestPage));
              onPageChange?.(bestPage, totalPages);
            }
            return bestPage;
          });
        }
      },
      { root, threshold: [0, 0.2, 0.45, 0.7] },
    );

    for (const el of sheetMapRef.current.values()) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, [totalPages]);

  const jumpToPage = useCallback(
    (pageNumber: number, snippet?: string) => {
      const safePage = clamp(Math.round(pageNumber), 1, totalPages);
      setCurrentPage(safePage);
      setPageInput(String(safePage));
      onPageChange?.(safePage, totalPages);

      const el = sheetMapRef.current.get(safePage);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }

      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      setPulsed({ page: safePage, snippet });
      pulseTimerRef.current = setTimeout(() => setPulsed(null), 2600);
    },
    [onPageChange, totalPages],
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
      getTotalPages: () => totalPages,
    };
    return () => {
      if (viewerRef) viewerRef.current = null;
    };
  }, [viewerRef, jumpToPage, currentPage, totalPages]);

  const matchedPages = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return DEMO_PAGES.filter((page) => {
      const hay = `${page.sectionCode} ${page.heading} ${page.lead} ${page.paragraphs.join(" ")} ${page.equation?.formula ?? ""} ${page.theorem?.statement ?? ""} ${page.keyTakeaway}`.toLowerCase();
      return hay.includes(q);
    }).map((p) => p.pageNumber);
  }, [findQuery]);

  useEffect(() => {
    setActiveMatchIdx(0);
    if (matchedPages.length > 0) {
      jumpToPage(matchedPages[0], findQuery);
    }
  }, [findQuery, matchedPages.length]);

  const stepMatch = (delta: 1 | -1) => {
    if (matchedPages.length === 0) return;
    const next = (activeMatchIdx + delta + matchedPages.length) % matchedPages.length;
    setActiveMatchIdx(next);
    jumpToPage(matchedPages[next], findQuery);
  };

  const highlightsByPage = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const hl of highlights) {
      const arr = map.get(hl.pageNumber) ?? [];
      arr.push(hl.text);
      map.set(hl.pageNumber, arr);
    }
    return map;
  }, [highlights]);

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
    const node = range.commonAncestorContainer;
    const el = node instanceof HTMLElement ? node : node.parentElement;
    if (!el || !stage.contains(el)) {
      setSelection(null);
      return;
    }

    const pageEl = el.closest<HTMLElement>("[data-demo-page]");
    const pageNumber = pageEl ? Number(pageEl.dataset.demoPage) || currentPage : currentPage;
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

  const handleToolbarAction = (kind: QuickActionKind, payload: TextSelectionPayload) => {
    onSelectionAction(kind, payload);
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleToolbarHighlight = (payload: TextSelectionPayload) => {
    const pageMeta = DEMO_PAGES.find((p) => p.pageNumber === payload.pageNumber);
    onAddHighlight({
      pageNumber: payload.pageNumber,
      text: payload.text,
      sectionTitle: pageMeta ? `${pageMeta.sectionCode} ${pageMeta.heading.replace(/^\d+(\.\d+)?\s*/, "")}` : null,
    });
    toast.success(`Saved highlight on Page ${payload.pageNumber}`);
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) jumpToPage(parsed);
    else setPageInput(String(currentPage));
  };

  const sheetWidth = Math.round(690 * zoom);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#ECECE8]">
      {/* Viewer control bar */}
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
              disabled={currentPage <= 1}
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
                className="h-6 w-10 rounded border border-line bg-canvas text-center font-mono text-xs tabular text-fg focus:border-champagne focus:bg-surface focus:outline-none"
              />
              <span className="font-mono text-[11px] tabular text-fg-3">/ {totalPages}</span>
            </form>

            <button
              type="button"
              disabled={currentPage >= totalPages}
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
              onClick={() => setZoom((z) => Number(clamp(z - 0.1, 0.8, 1.35).toFixed(2)))}
              className="inline-flex size-6 items-center justify-center rounded text-fg-2 transition-colors hover:bg-surface hover:text-fg"
            >
              <Minus className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Reset zoom to 100%"
              className="inline-flex h-6 min-w-12 items-center justify-center rounded px-1.5 font-mono text-[11px] tabular text-fg transition-colors hover:bg-surface"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Number(clamp(z + 0.1, 0.8, 1.35).toFixed(2)))}
              className="inline-flex size-6 items-center justify-center rounded text-fg-2 transition-colors hover:bg-surface hover:text-fg"
            >
              <Plus className="size-3" />
            </button>
          </div>

          {zoom !== 1 && (
            <Tooltip content="Reset zoom">
              <button
                type="button"
                onClick={() => setZoom(1)}
                aria-label="Reset zoom"
                className="inline-flex size-7 items-center justify-center rounded-md text-fg-2 hover:bg-surface-2 hover:text-fg"
              >
                <RotateCcw className="size-3.5" />
              </button>
            </Tooltip>
          )}

          <Tooltip content="Find in lecture notes">
            <button
              type="button"
              onClick={() => {
                setFindOpen((v) => {
                  const next = !v;
                  if (next) setTimeout(() => findInputRef.current?.focus(), 40);
                  return next;
                });
              }}
              aria-label="Find in document"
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

      {/* Collapsible Find bar */}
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
                stepMatch(e.shiftKey ? -1 : 1);
              }
            }}
            placeholder="Find term (e.g. Jacobian, sigmoid, residual)…"
            aria-label="Search lecture notes"
            className="h-7 min-w-0 flex-1 bg-transparent text-xs text-fg placeholder:text-fg-3 focus:outline-none"
          />
          <span className="shrink-0 font-mono text-[11px] tabular text-fg-3">
            {findQuery.trim().length < 2
              ? "Type 2+ chars"
              : matchedPages.length > 0
                ? `${activeMatchIdx + 1} / ${matchedPages.length} pages`
                : "0 matches"}
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={matchedPages.length === 0}
              onClick={() => stepMatch(-1)}
              aria-label="Previous match"
              className="inline-flex size-6 items-center justify-center rounded text-fg-2 hover:bg-surface-2 hover:text-fg disabled:opacity-40"
            >
              <ChevronUp className="size-3.5" />
            </button>
            <button
              type="button"
              disabled={matchedPages.length === 0}
              onClick={() => stepMatch(1)}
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
            aria-label="Close find bar"
            className="inline-flex size-6 items-center justify-center rounded text-fg-3 hover:bg-surface-2 hover:text-fg"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Main split: Outline rail + Academic paper sheets */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {railOpen && (
          <div className="z-20 h-full shrink-0 max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:shadow-lg">
            <ViewerOutlineRail
              outline={DEMO_OUTLINE}
              totalPages={totalPages}
              currentPage={currentPage}
              highlights={highlights}
              activeTab={railTab}
              onTabChange={setRailTab}
              onSelectPage={(page, snippet) => jumpToPage(page, snippet)}
              onAskHighlight={onAskHighlight}
              onRemoveHighlight={onRemoveHighlight}
              onClose={() => setRailOpen(false)}
            />
          </div>
        )}

        <div
          ref={scrollContainerRef}
          onScroll={() => {
            if (selection) setSelection(null);
          }}
          className="relative min-h-0 flex-1 overflow-auto px-3 py-5 sm:px-6"
        >
          <div
            ref={stageRef}
            onMouseUp={captureSelection}
            onKeyUp={captureSelection}
            className="relative mx-auto flex flex-col items-center gap-6"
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

            {DEMO_PAGES.map((page: DemoAcademicPage) => {
              const isPulsed = pulsed?.page === page.pageNumber;
              const savedSnippets = highlightsByPage.get(page.pageNumber) ?? [];
              const activeQuery = findOpen ? findQuery : "";
              const pulseSnippet = isPulsed ? pulsed?.snippet : undefined;

              return (
                <article
                  key={page.pageNumber}
                  ref={(el) => {
                    if (el) sheetMapRef.current.set(page.pageNumber, el);
                    else sheetMapRef.current.delete(page.pageNumber);
                  }}
                  data-demo-page={page.pageNumber}
                  style={{ maxWidth: `${sheetWidth}px` }}
                  className={cn(
                    "relative w-full rounded-[4px] bg-surface px-6 py-7 text-fg shadow-sm ring-1 transition-shadow duration-300 sm:px-11 sm:py-10",
                    isPulsed
                      ? "ring-2 ring-gold shadow-[0_0_0_6px_rgb(245_185_27/0.22),0_12px_32px_-8px_rgb(17_18_20/0.14)]"
                      : "ring-black/8",
                  )}
                >
                  {/* Golden citation jump badge */}
                  {isPulsed && (
                    <div className="pointer-events-none absolute right-4 top-3.5 inline-flex items-center gap-1.5 rounded-full border border-gold-line bg-gold-tint px-2.5 py-0.5 text-[11px] font-semibold text-gold-ink shadow-xs animate-fade-in">
                      <Sparkles className="size-3 text-champagne" aria-hidden />
                      Cited · Page {page.pageNumber}
                    </div>
                  )}

                  {/* Academic running header */}
                  <div className="mb-6 flex items-center justify-between border-b border-line-subtle pb-2.5 font-mono text-[10.5px] tracking-[0.06em] text-fg-3">
                    <span>{page.runningHeader}</span>
                    <span className="tabular">
                      {page.sectionCode} · PAGE {page.pageNumber} OF {totalPages}
                    </span>
                  </div>

                  {/* Cover title masthead on Page 1 */}
                  {page.pageNumber === 1 && (
                    <div className="mb-6 border-b border-line pb-5">
                      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-gold-ink">
                        {DEMO_DOCUMENT_META.courseCode} · {DEMO_DOCUMENT_META.courseTitle}
                      </p>
                      <h1 className="mt-1.5 text-[22px] font-semibold leading-7 tracking-[-0.025em] text-fg sm:text-[25px] sm:leading-8">
                        {DEMO_DOCUMENT_META.title}
                      </h1>
                      <p className="mt-2 text-xs text-fg-2">
                        {DEMO_DOCUMENT_META.authors} · {DEMO_DOCUMENT_META.semester}
                      </p>
                    </div>
                  )}

                  {/* Section heading */}
                  <div className="mb-3 flex items-baseline gap-2.5">
                    <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] font-medium text-fg-2">
                      {page.sectionCode}
                    </span>
                    <h2 className="text-[17px] font-semibold leading-6 tracking-[-0.02em] text-fg sm:text-[18px]">
                      {page.heading}
                    </h2>
                  </div>

                  {/* Lead statement */}
                  <p className="text-[14px] font-medium leading-[23px] text-fg/90">
                    {renderHighlightedText(page.lead, activeQuery, savedSnippets, pulseSnippet)}
                  </p>

                  {/* Body paragraphs */}
                  <div className="mt-3.5 space-y-3 text-[13.5px] leading-[22px] text-fg-2">
                    {page.paragraphs.map((para, idx) => (
                      <p key={idx} className="text-fg/85">
                        {renderHighlightedText(para, activeQuery, savedSnippets, pulseSnippet)}
                      </p>
                    ))}
                  </div>

                  {/* Equation block */}
                  {page.equation && (
                    <figure className="my-5 rounded-lg border border-line bg-canvas/85 px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <code className="font-mono text-[12.5px] leading-6 text-fg sm:text-[13px]">
                          {page.equation.formula}
                        </code>
                        <span className="ml-auto shrink-0 font-mono text-[11px] text-fg-3">
                          {page.equation.label}
                        </span>
                      </div>
                      <figcaption className="mt-1.5 text-[11.5px] leading-4.5 text-fg-2">
                        {page.equation.caption}
                      </figcaption>
                    </figure>
                  )}

                  {/* Theorem / Definition / Stability Criterion callout */}
                  {page.theorem && (
                    <div className="my-5 rounded-r-lg border border-line border-l-2 border-l-gold bg-gold-tint/35 px-4 py-3">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-gold-ink">
                          {page.theorem.tag}
                        </span>
                        <span className="text-[13px] font-semibold text-fg">{page.theorem.title}</span>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-5.5 text-fg/85">
                        {renderHighlightedText(page.theorem.statement, activeQuery, savedSnippets, pulseSnippet)}
                      </p>
                    </div>
                  )}

                  {/* Academic Figure */}
                  {page.figure && (
                    <figure className="my-5 rounded-lg border border-line bg-canvas/60 p-4">
                      <DemoAcademicFigure id={page.figure.id} />
                      <figcaption className="mt-2.5 border-t border-line-subtle pt-2 text-[11.5px] leading-4.5 text-fg-2">
                        <span className="font-mono font-semibold text-fg">{page.figure.label}</span>
                        {" — "}
                        {page.figure.caption}
                      </figcaption>
                    </figure>
                  )}

                  {/* Bottom Key Takeaway strip */}
                  <div className="mt-6 flex items-start justify-between gap-4 border-t border-line-subtle pt-3.5">
                    <p className="text-[12px] leading-5 text-fg-2">
                      <span className="font-semibold text-fg">Key takeaway: </span>
                      {renderHighlightedText(page.keyTakeaway, activeQuery, savedSnippets, pulseSnippet)}
                    </p>
                    <span className="shrink-0 font-mono text-[11px] tabular text-fg-3">
                      {page.pageNumber}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
