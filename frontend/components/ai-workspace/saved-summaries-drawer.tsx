"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookMarked, Copy, ExternalLink, FileText, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/states";
import { PreviewBadge } from "@/components/preview";
import { useSavedSummaries } from "@/features/summaries/use-saved-summaries";
import { previewCourses } from "@/mocks/learning";
import { timeAgo } from "@/lib/utils";
import type { CourseSummaryDto } from "@/types/summaries";

export function SavedSummariesDrawer({
  open,
  onOpenChange,
  currentDocumentId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  currentDocumentId?: string;
}) {
  const { summaries, removeSummaryDraft } = useSavedSummaries();
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<"all" | "current">(currentDocumentId ? "current" : "all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [activeId, setActiveId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter((s) => {
      if (scope === "current" && currentDocumentId && s.documentId !== currentDocumentId) return false;
      if (courseFilter !== "all" && s.courseId !== courseFilter) return false;
      if (
        q &&
        !s.title.toLowerCase().includes(q) &&
        !s.content.toLowerCase().includes(q) &&
        !s.documentTitle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [summaries, scope, currentDocumentId, courseFilter, search]);

  const activeSummary: CourseSummaryDto | null =
    filtered.find((s) => s.id === activeId) ?? filtered[0] ?? null;

  async function copyContent(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Summary copied to clipboard");
    } catch {
      toast.error("Could not copy summary");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Saved Course Summaries"
        description="Browse local summary drafts saved from your AI Study Workspace sessions."
        className="max-w-3xl overflow-hidden"
      >
        <div className="mt-3 border-b border-line pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <PreviewBadge feature="summaries" />
            <p className="text-xs text-fg-2">
              Stored as <strong className="font-medium text-fg">local browser drafts</strong> — server persistence awaits <code className="font-mono text-gold-ink">POST /api/summaries/</code>.
            </p>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex-1">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search saved summaries…"
                leading={<Search />}
                aria-label="Search saved summaries"
              />
            </div>
            {currentDocumentId && (
              <div className="inline-flex rounded-md border border-line bg-surface p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setScope("current")}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    scope === "current" ? "bg-gold-tint text-gold-ink" : "text-fg-2 hover:text-fg"
                  }`}
                >
                  This document
                </button>
                <button
                  type="button"
                  onClick={() => setScope("all")}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    scope === "all" ? "bg-gold-tint text-gold-ink" : "text-fg-2 hover:text-fg"
                  }`}
                >
                  All ({summaries.length})
                </button>
              </div>
            )}
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="w-full sm:w-40" aria-label="Filter summaries by course">
                <SelectValue placeholder="All courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All courses</SelectItem>
                {previewCourses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="max-h-[62vh] overflow-y-auto">
          {filtered.length === 0 ? (
            <EmptyState
              icon={BookMarked}
              title="No saved summaries yet"
              description="Click 'Save draft' on any AI Tutor explanation or retrieved summary inside the Study Workspace to keep it here for quick revision."
            />
          ) : (
            <div className="grid divide-y divide-line md:grid-cols-12 md:divide-x md:divide-y-0">
              <div className="max-h-[58vh] divide-y divide-line-subtle overflow-y-auto md:col-span-5">
                {filtered.map((item) => {
                  const isActive = activeSummary?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveId(item.id)}
                      className={`block w-full px-4 py-3 text-left transition-colors ${
                        isActive ? "bg-gold-tint/70" : "hover:bg-canvas"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="neutral" className="font-mono text-[10px]">
                          {item.courseCode}
                        </Badge>
                        <span className="font-mono text-[10px] text-fg-3">{timeAgo(item.createdAt)}</span>
                      </div>
                      <p className="mt-1.5 line-clamp-1 text-[13px] font-semibold text-fg">{item.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-fg-2">{item.documentTitle}</p>
                    </button>
                  );
                })}
              </div>

              {activeSummary && (
                <div className="flex flex-col justify-between p-5 md:col-span-7">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone="gold">Local draft · browser only</Badge>
                      <span className="font-mono text-xs text-fg-3">
                        {activeSummary.sourcePages.length > 0
                          ? `Pages: ${activeSummary.sourcePages.join(", ")}`
                          : "Document excerpt"}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-fg">{activeSummary.title}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-fg-2">
                      <FileText className="size-3.5" />
                      {activeSummary.documentTitle}
                    </p>
                    <div className="mt-4 whitespace-pre-wrap rounded-lg border border-line-subtle bg-canvas p-4 text-[13px] leading-6 text-fg">
                      {activeSummary.content}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-4">
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" size="xs" onClick={() => void copyContent(activeSummary.content)}>
                        <Copy className="size-3.5" />
                        Copy
                      </Button>
                      <Button
                        variant="danger-ghost"
                        size="xs"
                        onClick={() => removeSummaryDraft(activeSummary.id)}
                      >
                        <Trash2 className="size-3.5" />
                        Delete draft
                      </Button>
                    </div>
                    <Button asChild variant="primary" size="xs">
                      <Link
                        href={`/workspace/${activeSummary.documentId}${
                          activeSummary.sourcePages[0] ? `?page=${activeSummary.sourcePages[0]}` : ""
                        }`}
                        onClick={() => onOpenChange(false)}
                      >
                        Open source document
                        <ExternalLink className="size-3" />
                      </Link>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

