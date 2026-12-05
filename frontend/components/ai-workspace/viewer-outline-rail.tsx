"use client";

import { useMemo, useState } from "react";
import { BookOpen, FileText, Highlighter, Sparkles, Trash2, X } from "lucide-react";
import type { DocumentHighlight, OutlineEntry } from "@/features/ai/workspace-types";
import { cn } from "@/lib/utils";

export type RailTab = "outline" | "pages" | "highlights";

interface ViewerOutlineRailProps {
  outline: OutlineEntry[];
  totalPages: number;
  currentPage: number;
  highlights: DocumentHighlight[];
  activeTab: RailTab;
  onTabChange: (tab: RailTab) => void;
  onSelectPage: (page: number, snippet?: string) => void;
  onAskHighlight: (hl: DocumentHighlight) => void;
  onRemoveHighlight: (id: string) => void;
  onClose: () => void;
}

export function ViewerOutlineRail({
  outline,
  totalPages,
  currentPage,
  highlights,
  activeTab,
  onTabChange,
  onSelectPage,
  onAskHighlight,
  onRemoveHighlight,
  onClose,
}: ViewerOutlineRailProps) {
  const [pageFilter, setPageFilter] = useState("");

  // Find deepest outline entry at or before currentPage
  const activeOutlineId = useMemo(() => {
    let match: OutlineEntry | null = null;
    for (const item of outline) {
      if (item.pageNumber <= currentPage) match = item;
      else break;
    }
    return match?.id ?? outline[0]?.id ?? null;
  }, [outline, currentPage]);

  const highlightCountByPage = useMemo(() => {
    const map = new Map<number, number>();
    for (const h of highlights) {
      map.set(h.pageNumber, (map.get(h.pageNumber) ?? 0) + 1);
    }
    return map;
  }, [highlights]);

  const pagesList = useMemo(() => {
    const all = Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1);
    const trimmed = pageFilter.trim();
    if (!trimmed) return all;
    return all.filter((p) => String(p).includes(trimmed));
  }, [totalPages, pageFilter]);

  return (
    <aside
      aria-label="Document navigation and highlights"
      className="flex h-full w-60 shrink-0 flex-col border-r border-line bg-surface"
    >
      {/* Compact segmented tab bar */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-1 border-b border-line-subtle px-2">
        <div role="tablist" aria-label="Document sidebar views" className="flex items-center gap-0.5">
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "outline"}
            onClick={() => onTabChange("outline")}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors",
              activeTab === "outline" ? "bg-surface-2 text-fg" : "text-fg-2 hover:text-fg",
            )}
          >
            <BookOpen className="size-3.5" aria-hidden />
            Outline
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "pages"}
            onClick={() => onTabChange("pages")}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors",
              activeTab === "pages" ? "bg-surface-2 text-fg" : "text-fg-2 hover:text-fg",
            )}
          >
            <FileText className="size-3.5" aria-hidden />
            Pages
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "highlights"}
            onClick={() => onTabChange("highlights")}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors",
              activeTab === "highlights" ? "bg-gold-tint text-gold-ink" : "text-fg-2 hover:text-fg",
            )}
          >
            <Highlighter className="size-3.5" aria-hidden />
            {highlights.length > 0 && (
              <span className="font-mono text-[10px] tabular">{highlights.length}</span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close outline panel"
          className="inline-flex size-6 items-center justify-center rounded text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {/* Tab Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {activeTab === "outline" && (
          <>
            {outline.length > 0 ? (
              <ul className="space-y-0.5">
                {outline.map((entry) => {
                  const isActive = entry.id === activeOutlineId;
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => onSelectPage(entry.pageNumber)}
                        style={{ paddingLeft: `${8 + entry.level * 12}px` }}
                        className={cn(
                          "group flex w-full items-start justify-between gap-2 rounded-md py-1.5 pr-2 text-left text-[12.5px] leading-4 transition-colors",
                          isActive
                            ? "border border-gold-line bg-gold-tint font-medium text-fg"
                            : "border border-transparent text-fg-2 hover:bg-surface-2 hover:text-fg",
                        )}
                      >
                        <span className="line-clamp-2">{entry.title}</span>
                        <span
                          className={cn(
                            "shrink-0 font-mono text-[11px] tabular",
                            isActive ? "text-gold-ink" : "text-fg-3 group-hover:text-fg-2",
                          )}
                        >
                          {entry.pageNumber}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="px-2 py-4">
                <p className="mb-2 text-xs text-fg-2">
                  No embedded table of contents in this PDF. Jump directly to any page:
                </p>
                <div className="space-y-0.5">
                  {Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onSelectPage(p)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors",
                        p === currentPage
                          ? "border border-gold-line bg-gold-tint font-medium text-fg"
                          : "text-fg-2 hover:bg-surface-2 hover:text-fg",
                      )}
                    >
                      <span>Page {p}</span>
                      {highlightCountByPage.get(p) ? (
                        <span className="size-1.5 rounded-full bg-gold" title="Contains saved highlights" />
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "pages" && (
          <div className="space-y-2">
            {totalPages > 12 && (
              <input
                type="text"
                inputMode="numeric"
                value={pageFilter}
                onChange={(e) => setPageFilter(e.target.value)}
                placeholder="Filter page #…"
                aria-label="Filter page numbers"
                className="h-7 w-full rounded-md border border-line bg-canvas px-2.5 font-mono text-xs text-fg placeholder:text-fg-3 focus:border-champagne focus:bg-surface focus:outline-none"
              />
            )}
            <div className="grid grid-cols-2 gap-1">
              {pagesList.map((p) => {
                const active = p === currentPage;
                const hlCount = highlightCountByPage.get(p) ?? 0;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onSelectPage(p)}
                    className={cn(
                      "flex items-center justify-between rounded-md border px-2.5 py-1.5 font-mono text-xs tabular transition-colors",
                      active
                        ? "border-gold-line bg-gold-tint font-semibold text-fg"
                        : "border-line-subtle bg-canvas/60 text-fg-2 hover:border-line hover:bg-surface-2 hover:text-fg",
                    )}
                  >
                    <span>p. {p}</span>
                    {hlCount > 0 && (
                      <span
                        className="inline-flex items-center gap-0.5 text-[10px] text-gold-ink"
                        title={`${hlCount} highlight${hlCount > 1 ? "s" : ""}`}
                      >
                        <span className="size-1.5 rounded-full bg-gold" />
                        {hlCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "highlights" && (
          <>
            {highlights.length === 0 ? (
              <div className="px-2 py-8 text-center">
                <div className="mx-auto mb-2.5 flex size-9 items-center justify-center rounded-lg border border-line bg-canvas text-fg-3">
                  <Highlighter className="size-4" />
                </div>
                <p className="text-xs font-medium text-fg">No highlights yet</p>
                <p className="mt-1 text-[11.5px] leading-4 text-fg-2">
                  Select any passage in the document and click <span className="font-medium text-fg">Highlight</span> to save key definitions or theorems here.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {highlights.map((hl) => (
                  <li
                    key={hl.id}
                    className="group rounded-lg border border-gold-line/70 bg-gold-tint/45 p-2.5 transition-colors hover:bg-gold-tint"
                  >
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectPage(hl.pageNumber, hl.text)}
                        className="font-mono text-[11px] font-medium text-gold-ink hover:underline"
                      >
                        Page {hl.pageNumber}
                        {hl.sectionTitle ? ` · ${hl.sectionTitle.slice(0, 18)}` : ""}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveHighlight(hl.id)}
                        aria-label="Remove highlight"
                        className="inline-flex size-5 items-center justify-center rounded text-fg-3 opacity-70 transition-colors hover:bg-danger-bg hover:text-danger-ink group-hover:opacity-100"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectPage(hl.pageNumber, hl.text)}
                      className="line-clamp-3 w-full text-left text-xs leading-4.5 text-fg"
                    >
                      “{hl.text}”
                    </button>
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onAskHighlight(hl)}
                        className="inline-flex items-center gap-1 rounded border border-gold-line bg-surface px-2 py-0.5 text-[11px] font-medium text-fg transition-colors hover:bg-gold hover:text-ink"
                      >
                        <Sparkles className="size-3 text-champagne" />
                        Explain passage
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
