"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileUp, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/controls";
import { Alert } from "@/components/ui/alert";
import { useUploadDocument } from "@/features/documents/use-documents";
import { useDocumentCourseTags } from "@/features/courses/local-course-tags";
import { previewCourses } from "@/mocks/learning";
import { ApiError } from "@/lib/api/errors";
import { cn, formatBytes } from "@/lib/utils";

const MAX_BYTES = 10 * 1024 * 1024; // Matches Backend/backend/apps/A_RAG/documents/validators.py

export function validateClientPdf(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf")) return "Only PDF files (.pdf) are accepted.";
  if (file.size === 0) return "The selected PDF file is empty.";
  if (file.size > MAX_BYTES) return "File exceeds the backend 10 MB upload limit.";
  return null;
}

export function UploadDocumentDialog({
  open,
  onOpenChange,
  defaultCourseId = "unassigned",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCourseId?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadDocument();
  const { assignCourse } = useDocumentCourseTags();

  const [file, setFile] = useState<File | null>(null);
  const [courseId, setCourseId] = useState<string>(defaultCourseId);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setFile(null);
    setProgress(0);
    setError(null);
    setDragging(false);
  }

  function pickFile(candidate: File | undefined) {
    if (!candidate) return;
    const problem = validateClientPdf(candidate);
    if (problem) {
      setError(problem);
      setFile(null);
      return;
    }
    setError(null);
    setFile(candidate);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files?.[0]);
  }

  async function handleUpload() {
    if (!file || upload.isPending) return;
    setError(null);
    setProgress(5);
    try {
      const created = await upload.mutateAsync({
        file,
        onProgress: (f) => setProgress(Math.round(f * 100)),
      });
      if (courseId && courseId !== "unassigned") {
        assignCourse(created.id, courseId);
      }
      toast.success("PDF uploaded to your library", {
        description: created.original_filename,
        action: {
          label: "Open workspace",
          onClick: () => router.push(`/workspace/${created.id}`),
        },
      });
      reset();
      onOpenChange(false);
    } catch (err) {
      setProgress(0);
      setError(err instanceof ApiError ? err.message : "Upload failed. Check your connection and try again.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!upload.isPending) {
          if (!next) reset();
          onOpenChange(next);
        }
      }}
    >
      <DialogContent
        title="Upload course PDF"
        description="Import lecture slides, chapters, or annotated papers into your private Athenia library."
      >
        <div className="mt-4 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label="Drop a PDF file or click to browse"
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors",
              dragging
                ? "border-gold bg-gold-tint"
                : file
                  ? "border-gold-line bg-gold-tint/50"
                  : "border-line bg-canvas hover:border-graphite hover:bg-surface-2/60",
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            {file ? (
              <div className="flex w-full items-center justify-between gap-3 text-left">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-gold-line bg-surface text-gold-ink">
                    <CheckCircle2 className="size-5 text-success" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-fg">{file.name}</p>
                    <p className="font-mono text-xs text-fg-2">{formatBytes(file.size)} · Ready to upload</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                  }}
                  aria-label="Remove selected file"
                  className="flex size-7 items-center justify-center rounded-md text-fg-2 hover:bg-surface hover:text-fg"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-gold-line bg-gold-tint text-ink">
                  <FileUp className="size-5" />
                </div>
                <p className="text-sm font-medium text-fg">Drop a university PDF here, or click to browse</p>
                <p className="mt-1 text-xs text-fg-2">PDF format · up to 10 MB · isolated to your account</p>
              </>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-medium text-fg">Course collection (optional)</label>
              <span className="text-[11px] text-fg-3">Saved locally until course API lands</span>
            </div>
            <Select value={courseId} onValueChange={setCourseId}>
              <SelectTrigger aria-label="Course collection">
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">General library (unassigned)</SelectItem>
                {previewCourses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {upload.isPending && (
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono text-xs text-fg-2">
                <span>Uploading to Athenia…</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} label="Upload progress" />
            </div>
          )}

          {error && <Alert tone="error">{error}</Alert>}
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={upload.isPending}>
            Cancel
          </Button>
          <Button variant="gold" onClick={handleUpload} disabled={!file} loading={upload.isPending}>
            <Upload />
            Upload PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
