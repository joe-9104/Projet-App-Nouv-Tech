"use client";

import { useEffect, useRef, useState } from "react";
import { Highlighter, Sparkles } from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist/types/src/display/api";
import type { TextLayer as PdfTextLayer } from "pdfjs-dist/types/src/display/text_layer";
import type { DocumentHighlight } from "@/features/ai/workspace-types";
import { cn } from "@/lib/utils";
import type { PdfJsModule } from "./pdf-engine";

interface PdfPageSurfaceProps {
  pdf: PDFDocumentProxy;
  pdfjs: PdfJsModule;
  pageNumber: number;
  scale: number;
  defaultSize: { width: number; height: number };
  scrollRoot: HTMLDivElement | null;
  isPriority: boolean;
  isFlashed: boolean;
  flashedSnippet?: string | null;
  searchQuery: string;
  pageHighlights: DocumentHighlight[];
  onAskHighlight: (hl: DocumentHighlight) => void;
  registerPageEl: (pageNumber: number, el: HTMLDivElement | null) => void;
}

function applyTextLayerHits(container: HTMLDivElement, searchQuery: string, flashedSnippet?: string | null) {
  const spans = container.querySelectorAll("span");
  const q = searchQuery.trim().toLowerCase();
  const snippetWords = flashedSnippet
    ? flashedSnippet
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 5)
        .slice(0, 6)
    : [];

  spans.forEach((span) => {
    const txt = (span.textContent ?? "").toLowerCase();
    if (!txt.trim()) {
      span.classList.remove("pdf-hit");
      return;
    }
    const matchesSearch = q.length >= 2 && txt.includes(q);
    const matchesSnippet = !matchesSearch && snippetWords.length > 0 && snippetWords.some((w) => txt.includes(w));
    if (matchesSearch || matchesSnippet) {
      span.classList.add("pdf-hit");
    } else {
      span.classList.remove("pdf-hit");
    }
  });
}

export function PdfPageSurface({
  pdf,
  pdfjs,
  pageNumber,
  scale,
  defaultSize,
  scrollRoot,
  isPriority,
  isFlashed,
  flashedSnippet,
  searchQuery,
  pageHighlights,
  onAskHighlight,
  registerPageEl,
}: PdfPageSurfaceProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);

  const [inView, setInView] = useState(isPriority);
  const [renderedOnce, setRenderedOnce] = useState(false);
  const [pageDims, setPageDims] = useState(defaultSize);

  const shouldRender = inView || isPriority || isFlashed;

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      {
        root: scrollRoot,
        rootMargin: "750px 0px",
        threshold: 0.01,
      },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [scrollRoot]);

  useEffect(() => {
    if (!shouldRender) return;

    let cancelled = false;
    let renderTask: RenderTask | null = null;
    let textLayerInstance: PdfTextLayer | null = null;

    const run = async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const baseVp = page.getViewport({ scale: 1 });
        setPageDims((prev) =>
          Math.abs(prev.width - baseVp.width) > 0.5 || Math.abs(prev.height - baseVp.height) > 0.5
            ? { width: baseVp.width, height: baseVp.height }
            : prev,
        );

        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const textContainer = textLayerRef.current;
        if (!canvas || !textContainer) return;

        const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2.5);
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;

        renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });

        textContainer.innerHTML = "";
        textContainer.style.width = `${Math.floor(viewport.width)}px`;
        textContainer.style.height = `${Math.floor(viewport.height)}px`;
        textContainer.style.setProperty("--total-scale-factor", String(viewport.scale));

        await renderTask.promise;
        if (cancelled) return;
        setRenderedOnce(true);

        const textContent = await page.getTextContent();
        if (cancelled || !textLayerRef.current) return;

        textLayerInstance = new pdfjs.TextLayer({
          textContentSource: textContent,
          container: textLayerRef.current,
          viewport,
        });
        await textLayerInstance.render();
        if (cancelled || !textLayerRef.current) return;

        applyTextLayerHits(textLayerRef.current, searchQuery, isFlashed ? flashedSnippet : null);
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name !== "RenderingCancelledException" && name !== "AbortException") {
          // Ignore transient cancellations during fast zoom/scroll
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // Ignore
      }
      try {
        textLayerInstance?.cancel();
      } catch {
        // Ignore
      }
    };
  }, [pdf, pdfjs, pageNumber, scale, shouldRender, isFlashed, flashedSnippet, searchQuery]);

  // Re-apply search/flash hits immediately when searchQuery changes without re-rendering canvas
  useEffect(() => {
    if (textLayerRef.current && renderedOnce) {
      applyTextLayerHits(textLayerRef.current, searchQuery, isFlashed ? flashedSnippet : null);
    }
  }, [searchQuery, isFlashed, flashedSnippet, renderedOnce]);

  const widthPx = Math.floor(pageDims.width * scale);
  const heightPx = Math.floor(pageDims.height * scale);

  return (
    <div
      ref={(el) => {
        wrapperRef.current = el;
        registerPageEl(pageNumber, el);
      }}
      data-page-number={pageNumber}
      className="flex flex-col items-center"
    >
      <div
        style={{ width: widthPx, minHeight: heightPx }}
        className={cn(
          "relative rounded-md border bg-white shadow-sm transition-[box-shadow,border-color] duration-300",
          isFlashed
            ? "border-gold ring-4 ring-gold/30 shadow-[0_0_0_1px_#F5B91B,0_14px_34px_-8px_rgb(245_185_27/0.28)]"
            : "border-line",
        )}
      >
        {isFlashed && (
          <div className="pointer-events-none absolute -top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-gold-line bg-gold px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink shadow-sm animate-fade-in">
            Cited source · Page {pageNumber}
          </div>
        )}

        {shouldRender ? (
          <>
            <canvas ref={canvasRef} className="block rounded-md" />
            <div ref={textLayerRef} className="pdf-text-layer" />
            {!renderedOnce && (
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-8">
                <div className="space-y-3">
                  <div className="skeleton h-4 w-1/3" />
                  <div className="skeleton h-3 w-full" />
                  <div className="skeleton h-3 w-11/12" />
                  <div className="skeleton h-3 w-4/5" />
                </div>
                <span className="self-end font-mono text-xs text-fg-3">Page {pageNumber}</span>
              </div>
            )}
          </>
        ) : (
          <div
            style={{ width: widthPx, height: heightPx }}
            className="flex flex-col justify-between p-8"
          >
            <div className="space-y-3 opacity-65">
              <div className="h-3.5 w-1/4 rounded bg-surface-2" />
              <div className="h-2.5 w-full rounded bg-surface-2" />
              <div className="h-2.5 w-5/6 rounded bg-surface-2" />
            </div>
            <span className="self-end font-mono text-xs text-fg-3 tabular">Page {pageNumber}</span>
          </div>
        )}
      </div>

      {/* Saved highlights strip attached cleanly beneath the page if present */}
      {pageHighlights.length > 0 && (
        <div
          style={{ maxWidth: widthPx }}
          className="mt-2 flex w-full flex-col gap-1.5"
        >
          {pageHighlights.map((hl) => (
            <div
              key={hl.id}
              className="flex items-center justify-between gap-3 rounded-md border border-gold-line bg-gold-tint/85 px-3 py-1.5 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Highlighter className="size-3.5 shrink-0 text-champagne" aria-hidden />
                <span className="truncate text-fg">“{hl.text}”</span>
              </div>
              <button
                type="button"
                onClick={() => onAskHighlight(hl)}
                className="inline-flex shrink-0 items-center gap-1 rounded bg-gold px-2 py-0.5 text-[11px] font-semibold text-ink transition-colors hover:bg-[#ffc933]"
              >
                <Sparkles className="size-3" aria-hidden />
                Explain
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
