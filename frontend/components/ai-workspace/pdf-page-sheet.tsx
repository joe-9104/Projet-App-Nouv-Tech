"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";
import { Sparkles } from "lucide-react";
import type { PdfJsModule } from "./pdf-engine";
import { cn } from "@/lib/utils";

interface PdfPageSheetProps {
  pdf: PDFDocumentProxy;
  pdfjs: PdfJsModule;
  pageNumber: number;
  scale: number;
  baseWidth: number;
  baseHeight: number;
  scrollRoot: HTMLElement | null;
  searchQuery: string;
  isPulsed: boolean;
  pulseSnippet?: string;
  highlightCount: number;
  registerSheetEl: (pageNumber: number, el: HTMLDivElement | null) => void;
}

function isCancelError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String((err as { name?: unknown }).name) : "";
  return name === "RenderingCancelledException" || name === "AbortException";
}

function applySpanHighlights(container: HTMLElement, query: string, pulseSnippet?: string) {
  const spans = container.querySelectorAll<HTMLSpanElement>("span");
  const normalizedQuery = query.trim().toLowerCase();
  const snippetTokens = pulseSnippet
    ? pulseSnippet
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4)
        .slice(0, 10)
    : [];

  for (const span of spans) {
    const raw = (span.textContent ?? "").toLowerCase();
    let hit = false;
    if (normalizedQuery && raw.includes(normalizedQuery)) {
      hit = true;
    } else if (snippetTokens.length > 0 && raw.length >= 4) {
      let matchedWords = 0;
      for (const token of snippetTokens) {
        if (raw.includes(token)) matchedWords++;
      }
      if (matchedWords >= 2 || (snippetTokens.length === 1 && matchedWords === 1)) {
        hit = true;
      }
    }
    span.classList.toggle("pdf-hit", hit);
  }
}

export function PdfPageSheet({
  pdf,
  pdfjs,
  pageNumber,
  scale,
  baseWidth,
  baseHeight,
  scrollRoot,
  searchQuery,
  isPulsed,
  pulseSnippet,
  highlightCount,
  registerSheetEl,
}: PdfPageSheetProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);

  const [inView, setInView] = useState(pageNumber <= 3);
  const [rendered, setRendered] = useState(false);
  const [dimensions, setDimensions] = useState({
    width: Math.round(baseWidth * scale),
    height: Math.round(baseHeight * scale),
  });

  useEffect(() => {
    registerSheetEl(pageNumber, wrapperRef.current);
    return () => registerSheetEl(pageNumber, null);
  }, [pageNumber, registerSheetEl]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    if (isPulsed) {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
          }
        }
      },
      {
        root: scrollRoot,
        rootMargin: "700px 0px",
        threshold: 0.01,
      },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRoot, isPulsed]);

  useEffect(() => {
    setDimensions({
      width: Math.round(baseWidth * scale),
      height: Math.round(baseHeight * scale),
    });
  }, [baseWidth, baseHeight, scale]);

  useEffect(() => {
    if (!inView) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    let textLayer: InstanceType<PdfJsModule["TextLayer"]> | null = null;

    const run = async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const cssWidth = Math.floor(viewport.width);
        const cssHeight = Math.floor(viewport.height);
        setDimensions({ width: cssWidth, height: cssHeight });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        renderTask = page.render({
          canvas,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });

        await renderTask.promise;
        if (cancelled) return;
        setRendered(true);

        const textLayerEl = textLayerRef.current;
        if (textLayerEl && !cancelled) {
          textLayerEl.innerHTML = "";
          textLayerEl.style.width = `${cssWidth}px`;
          textLayerEl.style.height = `${cssHeight}px`;
          textLayerEl.style.setProperty("--total-scale-factor", String(scale));

          const textContent = await page.getTextContent();
          if (cancelled) return;

          textLayer = new pdfjs.TextLayer({
            textContentSource: textContent,
            container: textLayerEl,
            viewport,
          });
          await textLayer.render();
          if (!cancelled) {
            applySpanHighlights(textLayerEl, searchQuery, isPulsed ? pulseSnippet : undefined);
          }
        }
      } catch (err) {
        if (!isCancelError(err) && !cancelled) {
          setRendered(false);
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // Ignore cancel race
      }
      try {
        textLayer?.cancel();
      } catch {
        // Ignore cancel race
      }
    };
  }, [inView, pdf, pdfjs, pageNumber, scale]);

  useEffect(() => {
    const textLayerEl = textLayerRef.current;
    if (!textLayerEl || !rendered) return;
    applySpanHighlights(textLayerEl, searchQuery, isPulsed ? pulseSnippet : undefined);
  }, [searchQuery, isPulsed, pulseSnippet, rendered]);

  return (
    <div
      ref={wrapperRef}
      data-pdf-page={pageNumber}
      style={{ width: dimensions.width, height: dimensions.height }}
      className={cn(
        "relative mx-auto shrink-0 overflow-hidden rounded-[4px] bg-white shadow-sm ring-1 transition-shadow duration-300",
        isPulsed
          ? "ring-2 ring-gold shadow-[0_0_0_6px_rgb(245_185_27/0.22),0_12px_32px_-8px_rgb(17_18_20/0.16)]"
          : "ring-black/8",
      )}
    >
      <canvas ref={canvasRef} className="block select-none" />
      <div ref={textLayerRef} className="pdf-text-layer" />

      {!rendered && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-surface p-8">
          <div className="space-y-3">
            <div className="skeleton h-3 w-1/3" />
            <div className="skeleton h-5 w-3/4" />
          </div>
          <div className="space-y-2.5">
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-11/12" />
            <div className="skeleton h-3 w-5/6" />
            <div className="skeleton h-3 w-2/3" />
          </div>
          <div className="flex items-center justify-between font-mono text-[11px] text-fg-3">
            <span>Rendering page {pageNumber}…</span>
            <span>p. {pageNumber}</span>
          </div>
        </div>
      )}

      {isPulsed && (
        <div className="pointer-events-none absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-gold-line bg-gold-tint/95 px-2.5 py-1 text-[11px] font-semibold text-gold-ink shadow-sm animate-fade-in">
          <Sparkles className="size-3 text-champagne" aria-hidden />
          Cited · Page {pageNumber}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 right-2.5 z-10 flex items-center gap-1.5">
        {highlightCount > 0 && (
          <span className="rounded bg-gold-tint/90 px-1.5 py-0.5 font-mono text-[10px] font-medium text-gold-ink ring-1 ring-gold-line/80">
            {highlightCount} hl
          </span>
        )}
        <span className="rounded bg-ink/65 px-1.5 py-0.5 font-mono text-[10px] tabular text-white/90">
          {pageNumber}
        </span>
      </div>
    </div>
  );
}
