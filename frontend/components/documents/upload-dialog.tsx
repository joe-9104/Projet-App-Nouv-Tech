"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  FileUp,
  FolderOpen,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useUploadDocument } from "@/features/documents/use-documents";
import { useDocumentCourseTags } from "@/features/courses/local-course-tags";
import { ApiError } from "@/lib/api/errors";
import { cn, formatBytes } from "@/lib/utils";

export const MAX_PDF_BYTES = 10 * 1024 * 1024; // Matches Backend/backend/apps/A_RAG/documents/validators.py
const EASE = [0.22, 1, 0.36, 1] as const;

export type PdfValidationIssue =
  | { kind: "oversized"; filename: string; fileSize: number; maxBytes: number }
  | { kind: "invalid_type"; filename: string }
  | { kind: "empty"; filename: string };

export function validateClientPdfDetailed(file: File): PdfValidationIssue | null {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return { kind: "invalid_type", filename: file.name };
  }
  if (file.size === 0) {
    return { kind: "empty", filename: file.name };
  }
  if (file.size > MAX_PDF_BYTES) {
    return { kind: "oversized", filename: file.name, fileSize: file.size, maxBytes: MAX_PDF_BYTES };
  }
  return null;
}

export function validateClientPdf(file: File): string | null {
  const issue = validateClientPdfDetailed(file);
  if (!issue) return null;
  if (issue.kind === "invalid_type") return "Only PDF files (.pdf) are accepted.";
  if (issue.kind === "empty") return "The selected PDF file is empty.";
  return "Your PDF is larger than the supported 10 MB limit.";
}

export function UploadValidationErrorCard({
  issue,
  onSelectAnother,
  onDismiss,
}: {
  issue: PdfValidationIssue;
  onSelectAnother: () => void;
  onDismiss?: () => void;
}) {
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="rounded-xl border border-[#e6bab5] bg-[#fdf5f4] p-4 shadow-xs"
    >
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#e6bab5] bg-white text-danger">
          <AlertTriangle className="size-4.5" aria-hidden />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13.5px] font-semibold text-fg">
              {issue.kind === "oversized"
                ? "Your PDF is larger than the supported limit."
                : issue.kind === "empty"
                  ? "The selected PDF file is empty."
                  : "Unsupported file format."}
            </p>
            {issue.kind === "oversized" && (
              <span className="rounded-full border border-[#e6bab5] bg-white px-2 py-0.5 font-mono text-[11px] font-medium tabular text-danger-ink">
                {formatBytes(issue.fileSize)} / 10 MB max
              </span>
            )}
          </div>

          <p className="text-xs leading-5 text-fg-2">
            {issue.kind === "oversized"
              ? "This file exceeds Athenia's 10 MB upload limit. Compress your PDF or split it into smaller chapters before uploading."
              : issue.kind === "empty"
                ? `"${issue.filename}" contains 0 bytes. Choose a valid lecture PDF with readable content.`
                : `"${issue.filename}" is not a PDF document. Only .pdf files are supported for course extraction.`}
          </p>

          {issue.kind === "oversized" && (
            <p className="truncate font-mono text-[11px] text-fg-3" title={issue.filename}>
              Selected file: {issue.filename}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1.5">
            <Button type="button" variant="secondary" size="xs" onClick={onSelectAnother}>
              <FolderOpen className="size-3.5" aria-hidden />
              Choose another file
            </Button>
            {onDismiss && (
              <Button type="button" variant="ghost" size="xs" onClick={onDismiss}>
                Dismiss
              </Button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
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
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadDocument();
  const { assignCourse } = useDocumentCourseTags();

  const [file, setFile] = useState<File | null>(null);
  const [courseId] = useState<string>(defaultCourseId);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [issue, setIssue] = useState<PdfValidationIssue | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);

  function reset() {
    setFile(null);
    setProgress(0);
    setIssue(null);
    setServerError(null);
    setDragging(false);
    setUploadedName(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function openPicker() {
    if (inputRef.current) {
      inputRef.current.value = "";
      inputRef.current.click();
    }
  }

  function pickFile(candidate: File | undefined) {
    if (!candidate) return;
    setServerError(null);
    setUploadedName(null);
    const problem = validateClientPdfDetailed(candidate);
    if (problem) {
      setIssue(problem);
      setFile(null);
      return;
    }
    setIssue(null);
    setFile(candidate);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files?.[0]);
  }

  async function handleUpload() {
    if (!file || upload.isPending) return;
    setIssue(null);
    setServerError(null);
    setProgress(8);
    try {
      const created = await upload.mutateAsync({
        file,
        onProgress: (f) => setProgress(Math.max(8, Math.round(f * 100))),
      });
      if (courseId && courseId !== "unassigned") {
        assignCourse(created.id, courseId);
      }
      setProgress(100);
      setUploadedName(created.original_filename);
      toast.success("PDF uploaded to your library", {
        description: created.original_filename,
        action: {
          label: "Open workspace",
          onClick: () => router.push(`/workspace/${created.id}`),
        },
      });
      window.setTimeout(() => {
        reset();
        onOpenChange(false);
      }, 900);
    } catch (err) {
      setProgress(0);
      setServerError(
        err instanceof ApiError ? err.message : "Upload failed. Check your connection and try again.",
      );
    }
  }

  const isSuccess = Boolean(uploadedName);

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
          <motion.div
            animate={dragging && !reduced ? { scale: 1.012 } : { scale: 1 }}
            transition={{ duration: 0.18, ease: EASE }}
            onDragOver={(e) => {
              e.preventDefault();
              if (!upload.isPending && !isSuccess) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => {
              if (!upload.isPending && !isSuccess) openPicker();
            }}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !upload.isPending && !isSuccess) {
                e.preventDefault();
                openPicker();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label="Drop a PDF file or click to browse"
            className={cn(
              "group relative flex min-h-[156px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-7 text-center transition-[border-color,background-color,box-shadow] duration-200 ease-out",
              dragging
                ? "border-gold bg-gold-tint/85 ring-4 ring-gold/15"
                : isSuccess
                  ? "border-success/50 bg-success-bg/50"
                  : file
                    ? "border-gold-line bg-gold-tint/45 shadow-xs"
                    : "border-line bg-canvas hover:border-gold-line/90 hover:bg-gold-tint/25",
              (upload.isPending || isSuccess) && "cursor-default",
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />

            <AnimatePresence mode="wait" initial={false}>
              {isSuccess ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.24, ease: EASE }}
                  className="flex flex-col items-center"
                >
                  <motion.div
                    initial={reduced ? undefined : { scale: 0.7 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 340, damping: 22 }}
                    className="mb-2.5 flex size-11 items-center justify-center rounded-full border border-success/30 bg-white text-success shadow-xs"
                  >
                    <CheckCircle2 className="size-6" aria-hidden />
                  </motion.div>
                  <p className="text-sm font-semibold text-fg">Upload complete</p>
                  <p className="mt-0.5 max-w-[320px] truncate font-mono text-xs text-fg-2">
                    {uploadedName}
                  </p>
                </motion.div>
              ) : file ? (
                <motion.div
                  key="selected"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-gold-line/60 bg-surface px-3.5 py-3 text-left shadow-xs"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-gold-line bg-gold-tint text-gold-ink">
                      <FileText className="size-5" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-fg">{file.name}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-fg-2">
                        <span>{formatBytes(file.size)}</span>
                        <span aria-hidden>·</span>
                        <span className={upload.isPending ? "text-gold-ink" : "text-success"}>
                          {upload.isPending ? `Uploading ${progress}%` : "Ready to upload"}
                        </span>
                      </p>
                    </div>
                  </div>
                  {!upload.isPending && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFile(null);
                        if (inputRef.current) inputRef.current.value = "";
                      }}
                      aria-label="Remove selected file"
                      className="flex size-7 shrink-0 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-canvas hover:text-fg"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  className="flex flex-col items-center"
                >
                  <motion.div
                    animate={
                      dragging && !reduced
                        ? { y: [0, -4, 0] }
                        : { y: 0 }
                    }
                    transition={
                      dragging && !reduced
                        ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
                        : { duration: 0.2 }
                    }
                    className="mb-3 flex size-11 items-center justify-center rounded-xl border border-gold-line bg-gold-tint text-ink shadow-xs transition-transform duration-200 group-hover:-translate-y-0.5"
                  >
                    <FileUp className="size-5" aria-hidden />
                  </motion.div>
                  <p className="text-sm font-medium text-fg">
                    {dragging ? "Release to attach your PDF" : "Drop a university PDF here, or click to browse"}
                  </p>
                  <p className="mt-1 text-xs text-fg-2">
                    PDF format · up to 10 MB · isolated to your account
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <AnimatePresence>
            {upload.isPending && (
              <motion.div
                key="progress"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="space-y-1.5"
              >
                <div className="flex justify-between font-mono text-xs text-fg-2">
                  <span>Uploading to Athenia…</span>
                  <span className="tabular">{progress}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Upload progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                  className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
                >
                  <motion.div
                    className="h-full rounded-full bg-gold"
                    initial={{ width: "0%" }}
                    animate={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {issue && (
              <UploadValidationErrorCard
                key="validation-issue"
                issue={issue}
                onSelectAnother={openPicker}
                onDismiss={() => setIssue(null)}
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {serverError && (
              <motion.div
                key="server-error"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE }}
              >
                <Alert tone="error">{serverError}</Alert>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={upload.isPending}>
            Cancel
          </Button>
          <Button
            variant="gold"
            onClick={handleUpload}
            disabled={!file || isSuccess}
            loading={upload.isPending}
            className="font-semibold"
          >
            <Upload />
            {upload.isPending ? "Uploading…" : "Upload PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
