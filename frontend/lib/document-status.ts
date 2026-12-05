import type { BackendDocumentStatus } from "@/types/api";

/**
 * UI processing pipeline. The backend currently exposes only four coarse
 * statuses (pending | processing | ready | error); `extracting` and `indexing`
 * are supported by the visuals so finer-grained statuses can be adopted the
 * moment the API reports them.
 */
export type DocumentUiStatus = "uploaded" | "extracting" | "processing" | "indexing" | "ready" | "failed";

export const PIPELINE: DocumentUiStatus[] = ["uploaded", "extracting", "indexing", "ready"];

export function toUiStatus(status: BackendDocumentStatus): DocumentUiStatus {
  switch (status) {
    case "pending":
      return "uploaded";
    case "processing":
      return "processing";
    case "ready":
      return "ready";
    case "error":
      return "failed";
  }
}

export const STATUS_META: Record<DocumentUiStatus, { label: string; tone: "neutral" | "info" | "warning" | "success" | "danger"; busy: boolean; hint: string }> = {
  uploaded: { label: "Uploaded", tone: "neutral", busy: false, hint: "Waiting to be processed" },
  extracting: { label: "Extracting", tone: "info", busy: true, hint: "Reading text, equations and figures" },
  processing: { label: "Processing", tone: "info", busy: true, hint: "Extracting and preparing the document" },
  indexing: { label: "Indexing", tone: "warning", busy: true, hint: "Building the search index" },
  ready: { label: "Ready", tone: "success", busy: false, hint: "Ready to study" },
  failed: { label: "Failed", tone: "danger", busy: false, hint: "Processing failed" },
};

/** 0..3 — index of the active pipeline step (for the stepper). */
export function pipelineIndex(status: DocumentUiStatus): number {
  switch (status) {
    case "uploaded":
      return 0;
    case "extracting":
    case "processing":
      return 1;
    case "indexing":
      return 2;
    case "ready":
      return 3;
    case "failed":
      return -1;
  }
}
