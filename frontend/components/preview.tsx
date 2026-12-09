"use client";

import { Info } from "lucide-react";
import { INTEGRATION, type IntegrationEntry, type IntegrationKey } from "@/config/integration";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Marks UI sections whose backend persistence endpoint is not yet implemented.
 * Returns null for live endpoints so authenticated screens stay clean.
 */
export function PreviewBadge({ feature, className }: { feature?: IntegrationKey; className?: string }) {
  const entry = feature ? INTEGRATION[feature] : null;
  if (entry?.status === "live") return null;

  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium leading-4 text-fg-2",
        className,
      )}
    >
      <Info className="size-3" aria-hidden />
      Backend pending
    </span>
  );
  if (!entry) return badge;
  return <Tooltip content={`Backend endpoint pending: ${entry.endpoints[0]}`}>{badge}</Tooltip>;
}

export function PreviewBanner({ feature, className }: { feature: IntegrationKey; className?: string }) {
  const entry: IntegrationEntry = INTEGRATION[feature];
  if (entry.status === "live") return null;

  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-[13px] leading-5",
        className,
      )}
    >
      <Info className="mt-0.5 size-4 shrink-0 text-fg-3" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-fg">{entry.label}</p>
        <p className="text-fg-2">
          Backend persistence is not connected for this module yet. No fake or sample user data is displayed.{" "}
          <span className="font-mono text-[11px] text-fg-3">{entry.endpoints[0]}</span>
        </p>
      </div>
    </div>
  );
}

/**
 * Removed in production mode: authenticated screens always show real user data
 * (or honest empty states) with no sample-data toggle.
 */
export function LearnerModeSwitch({ className }: { className?: string }) {
  void className;
  return null;
}
