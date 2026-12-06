"use client";

import type { PDFDocumentProxy, PDFPageProxy, TextItem } from "pdfjs-dist/types/src/display/api";
import type { OutlineEntry } from "@/features/ai/workspace-types";

export type PdfJsModule = typeof import("pdfjs-dist");

let pdfjsPromise: Promise<PdfJsModule> | null = null;

/** Dynamically loads pdfjs-dist v6 in the browser and configures its module worker once. */
export async function loadPdfJs(): Promise<PdfJsModule> {
  if (typeof window === "undefined") {
    throw new Error("PDF.js can only be loaded in the browser.");
  }
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((mod) => {
      if (!mod.GlobalWorkerOptions.workerSrc) {
        mod.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
      }
      return mod;
    });
  }
  return pdfjsPromise;
}

interface RawOutlineNode {
  title: string;
  dest: string | unknown[] | null;
  items?: RawOutlineNode[];
}

async function resolveDestToPageNumber(
  pdf: PDFDocumentProxy,
  dest: string | unknown[] | null,
): Promise<number | null> {
  try {
    let explicit: unknown[] | null = null;
    if (typeof dest === "string") {
      explicit = await pdf.getDestination(dest);
    } else if (Array.isArray(dest)) {
      explicit = dest;
    }
    if (!explicit || explicit.length === 0) return null;

    const first = explicit[0];
    if (typeof first === "number") {
      return Math.min(Math.max(1, first + 1), pdf.numPages);
    }
    if (first && typeof first === "object" && "num" in first && "gen" in first) {
      const idx = await pdf.getPageIndex(first as { num: number; gen: number });
      return Math.min(Math.max(1, idx + 1), pdf.numPages);
    }
    return null;
  } catch {
    return null;
  }
}

/** Extracts a flat indented list of outline bookmarks with resolved 1-based page numbers. */
export async function resolvePdfOutline(pdf: PDFDocumentProxy): Promise<OutlineEntry[]> {
  try {
    const raw = (await pdf.getOutline()) as RawOutlineNode[] | null;
    if (!raw || raw.length === 0) return [];

    const entries: OutlineEntry[] = [];
    let counter = 0;

    const walk = async (nodes: RawOutlineNode[], level: number) => {
      for (const node of nodes) {
        const cleanTitle = (node.title ?? "").replace(/\s+/g, " ").trim();
        const pageNumber = await resolveDestToPageNumber(pdf, node.dest);
        if (cleanTitle && pageNumber !== null) {
          entries.push({
            id: `outline-${counter++}-p${pageNumber}`,
            title: cleanTitle,
            pageNumber,
            level: Math.min(level, 3),
          });
        }
        if (Array.isArray(node.items) && node.items.length > 0 && entries.length < 180) {
          await walk(node.items, level + 1);
        }
      }
    };

    await walk(raw, 0);
    return entries;
  } catch {
    return [];
  }
}

function isTextItem(item: unknown): item is TextItem {
  return Boolean(item && typeof item === "object" && "str" in item && typeof (item as TextItem).str === "string");
}

export async function extractSinglePageText(page: PDFPageProxy): Promise<string> {
  try {
    const tc = await page.getTextContent();
    const parts: string[] = [];
    for (const item of tc.items) {
      if (isTextItem(item)) {
        parts.push(item.str);
        if (item.hasEOL) parts.push("\n");
        else parts.push(" ");
      }
    }
    return parts.join("").replace(/[ \t]+/g, " ").trim();
  } catch {
    return "";
  }
}

/** Extracts plain text per page sequentially in small idle batches so Find-in-PDF stays responsive. */
export async function extractAllPagesText(
  pdf: PDFDocumentProxy,
  signal: AbortSignal,
  onBatch?: (map: Map<number, string>) => void,
): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  const total = pdf.numPages;

  for (let p = 1; p <= total; p++) {
    if (signal.aborted) break;
    try {
      const page = await pdf.getPage(p);
      const text = await extractSinglePageText(page);
      map.set(p, text);
      if (p % 6 === 0 || p === total) {
        onBatch?.(new Map(map));
        await new Promise((r) => setTimeout(r, 0));
      }
    } catch {
      map.set(p, "");
    }
  }
  return map;
}
