import { AlertCircle, CheckCircle2, CircleDashed, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { PIPELINE, STATUS_META, pipelineIndex, toUiStatus, type DocumentUiStatus } from "@/lib/document-status";
import type { BackendDocumentStatus } from "@/types/api";

const TONE: Record<string, string> = {
  neutral: "border-line bg-surface-2 text-fg-2",
  info: "border-[#d5deef] bg-info-bg text-info-ink",
  warning: "border-[#f1dfb6] bg-warning-bg text-warning-ink",
  success: "border-[#cfe6de] bg-success-bg text-success",
  danger: "border-[#f0d3cf] bg-danger-bg text-danger-ink",
};

export function DocumentStatusBadge({ status, className }: { status: BackendDocumentStatus | DocumentUiStatus; className?: string }) {
  const ui: DocumentUiStatus = (["pending", "processing", "ready", "error"] as string[]).includes(status)
    ? toUiStatus(status as BackendDocumentStatus)
    : (status as DocumentUiStatus);
  const meta = STATUS_META[ui];
  const Icon = ui === "ready" ? CheckCircle2 : ui === "failed" ? AlertCircle : meta.busy ? Loader2 : CircleDashed;
  return (
    <span
      title={meta.hint}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
        TONE[meta.tone],
        className,
      )}
    >
      <Icon className={cn("size-3", meta.busy && "animate-spin [animation-duration:1.8s]")} aria-hidden />
      {meta.label}
    </span>
  );
}

/** Compact 4-step progress rail: Uploaded → Extracting → Indexing → Ready. */
export function ProcessingRail({ status, className }: { status: BackendDocumentStatus | DocumentUiStatus; className?: string }) {
  const ui: DocumentUiStatus = (["pending", "processing", "ready", "error"] as string[]).includes(status)
    ? toUiStatus(status as BackendDocumentStatus)
    : (status as DocumentUiStatus);
  const idx = pipelineIndex(ui);
  const failed = ui === "failed";
  return (
    <ol className={cn("flex items-center gap-1", className)} aria-label={`Processing: ${STATUS_META[ui].label}`}>
      {PIPELINE.map((step, i) => {
        const done = !failed && i < idx;
        const active = !failed && i === idx && ui !== "ready";
        return (
          <li key={step} className="flex items-center gap-1">
            <span
              className={cn(
                "h-1 w-6 rounded-full transition-colors",
                failed ? "bg-danger/30" : done || ui === "ready" ? "bg-success" : active ? "bg-gold animate-pulse-dot" : "bg-line",
              )}
            />
          </li>
        );
      })}
    </ol>
  );
}
