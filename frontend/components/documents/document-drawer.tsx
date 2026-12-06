"use client";

import Link from "next/link";
import { Download, ExternalLink, Hash, Layers, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/controls";
import { DocumentStatusBadge, ProcessingRail } from "./document-status";
import { STATUS_META, PIPELINE, pipelineIndex, toUiStatus } from "@/lib/document-status";
import { documentsApi } from "@/features/documents/documents.api";
import { useIndexDocument } from "@/features/documents/use-documents";
import { previewCourses } from "@/mocks/learning";
import { ApiError } from "@/lib/api/errors";
import { formatDate, timeAgo } from "@/lib/utils";
import type { DocumentDto } from "@/types/api";

export function DocumentDetailDialog({
  document,
  open,
  onOpenChange,
  courseId,
  onAssignCourse,
  onRequestDelete,
}: {
  document: DocumentDto | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  courseId?: string;
  onAssignCourse: (docId: string, courseId: string) => void;
  onRequestDelete?: (doc: DocumentDto) => void;
}) {
  const indexMutation = useIndexDocument();
  if (!document) return null;

  const uiStatus = toUiStatus(document.status);
  const currentStep = pipelineIndex(uiStatus);

  async function handleIndex() {
    if (!document) return;
    try {
      const res = await indexMutation.mutateAsync(document.id);
      toast.success(`Indexed ${res.chunk_count} chunks`, { description: `Generation ${res.generation.slice(0, 8)}` });
    } catch (err) {
      toast.error("Indexing did not complete", {
        description: err instanceof ApiError ? err.message : "Could not index this document right now.",
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={document.original_filename} description="Document metadata, extraction pipeline, and actions" className="max-w-xl">
        <div className="mt-4 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-canvas p-3.5">
            <div className="space-y-1">
              <p className="eyebrow">Processing status</p>
              <div className="flex items-center gap-2.5">
                <DocumentStatusBadge status={document.status} />
                <span className="text-xs text-fg-2">{STATUS_META[uiStatus].hint}</span>
              </div>
            </div>
            <ProcessingRail status={document.status} />
          </div>

          {/* 4-stage visual pipeline breakdown */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PIPELINE.map((stage, idx) => {
              const reached = uiStatus !== "failed" && idx <= currentStep;
              return (
                <div
                  key={stage}
                  className={`rounded-lg border px-3 py-2.5 ${
                    reached ? "border-gold-line bg-gold-tint/55" : "border-line-subtle bg-surface"
                  }`}
                >
                  <p className="font-mono text-[10px] uppercase text-fg-3">0{idx + 1}</p>
                  <p className="mt-0.5 text-xs font-medium text-fg">{STATUS_META[stage].label}</p>
                </div>
              );
            })}
          </div>

          <dl className="divide-y divide-line-subtle rounded-lg border border-line text-[13px]">
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="flex items-center gap-2 text-fg-2">
                <Hash className="size-3.5 text-fg-3" />
                Document ID
              </dt>
              <dd className="truncate font-mono text-xs text-fg">{document.id}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="text-fg-2">Uploaded</dt>
              <dd className="font-mono text-xs text-fg">
                {formatDate(document.created_at)} ({timeAgo(document.created_at)})
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="text-fg-2">Last updated</dt>
              <dd className="font-mono text-xs text-fg">{timeAgo(document.updated_at)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <dt className="flex items-center gap-2 text-fg-2">
                <Layers className="size-3.5 text-fg-3" />
                Course tag (local)
              </dt>
              <dd className="w-52">
                <Select value={courseId || "unassigned"} onValueChange={(v) => onAssignCourse(document.id, v)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {previewCourses.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.code} — {c.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </dd>
            </div>
          </dl>
        </div>

        <DialogFooter className="sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={handleIndex} loading={indexMutation.isPending}>
              <RefreshCw />
              Run RAG index
            </Button>
            <Button asChild variant="secondary" size="sm">
              <a href={documentsApi.fileUrl(document.id)} download={document.original_filename}>
                <Download />
                Download PDF
              </a>
            </Button>
            {onRequestDelete && (
              <Button variant="danger-ghost" size="sm" onClick={() => onRequestDelete(document)}>
                <Trash2 />
                Delete
              </Button>
            )}
          </div>
          <Button asChild variant="gold" size="sm">
            <Link href={`/workspace/${document.id}`} onClick={() => onOpenChange(false)}>
              <Sparkles />
              Open in Workspace
              <ExternalLink className="size-3.5" />
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
