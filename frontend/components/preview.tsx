"use client";

import { FlaskConical, UserCheck } from "lucide-react";
import { INTEGRATION, type IntegrationEntry, type IntegrationKey } from "@/config/integration";
import { useLearnerDataMode } from "@/features/analytics/use-data-mode";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Marks UI that renders NON-backend data. Required on every screen/section that
 * shows mock content so preview data is never mistaken for real student data.
 */
export function PreviewBadge({ feature, className }: { feature?: IntegrationKey; className?: string }) {
  const entry = feature ? INTEGRATION[feature] : null;
  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-dashed border-gold-line bg-gold-tint px-2 py-0.5 text-[11px] font-medium leading-4 text-gold-ink",
        className,
      )}
    >
      <FlaskConical className="size-3" aria-hidden />
      Preview data
    </span>
  );
  if (!entry) return badge;
  return <Tooltip content={`Sample data — backend endpoint pending: ${entry.endpoints[0]}`}>{badge}</Tooltip>;
}

export function PreviewBanner({ feature, className }: { feature: IntegrationKey; className?: string }) {
  const entry: IntegrationEntry = INTEGRATION[feature];
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-dashed border-gold-line bg-gold-tint/70 px-4 py-3 text-[13px] leading-5",
        className,
      )}
    >
      <FlaskConical className="mt-0.5 size-4 shrink-0 text-gold-ink" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-fg">Preview — sample data</p>
        <p className="text-fg-2">
          {entry.label} isn’t connected to the backend yet, so this page shows illustrative data, not your real progress.
          {entry.note ? ` ${entry.note}` : ""}{" "}
          <span className="font-mono text-[11px] text-gold-ink">{entry.endpoints[0]}</span>
        </p>
      </div>
    </div>
  );
}

/**
 * Compact segmented control allowing students & evaluators to toggle between
 * the honest zero-history (new student) state and the clearly badged sample
 * preview fixtures until System B & C APIs are available.
 */
export function LearnerModeSwitch({ className }: { className?: string }) {
  const { isZeroHistory, setMode } = useLearnerDataMode();
  return (
    <div
      role="group"
      aria-label="Learner data display mode"
      className={cn(
        "inline-flex items-center rounded-lg border border-line bg-surface p-0.5 text-xs shadow-xs",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setMode("preview")}
        aria-pressed={!isZeroHistory}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors",
          !isZeroHistory ? "bg-gold-tint text-gold-ink" : "text-fg-2 hover:text-fg",
        )}
      >
        <FlaskConical className="size-3" aria-hidden />
        Sample preview
      </button>
      <button
        type="button"
        onClick={() => setMode("zero-history")}
        aria-pressed={isZeroHistory}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors",
          isZeroHistory ? "bg-ink text-white" : "text-fg-2 hover:text-fg",
        )}
      >
        <UserCheck className="size-3" aria-hidden />
        Zero-history state
      </button>
    </div>
  );
}
