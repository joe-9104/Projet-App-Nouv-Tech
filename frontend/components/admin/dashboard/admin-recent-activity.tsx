"use client";

import { History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SectionHeader, Surface } from "@/components/ui/surface";

/**
 * Honest audit-log boundary: Django does not yet expose GET /api/admin/activity-logs/.
 * Never fabricates administrative events or fake administrator names.
 */
export function AdminRecentActivity() {
  return (
    <Surface className="p-5 sm:p-6">
      <SectionHeader
        eyebrow="Audit Trail"
        title="Recent Activity"
        description="Chronological log of user edits, proposal moderation, and catalog updates."
        action={
          <Badge tone="neutral" className="font-mono text-[10px]">
            API pending
          </Badge>
        }
      />

      <div className="mt-4 flex flex-col items-start gap-3 rounded-xl border border-dashed border-line bg-canvas/50 p-5 sm:flex-row sm:items-center">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg-3">
          <History className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-fg">
            Administrative activity logs are not yet exposed by the backend
          </p>
          <p className="mt-0.5 text-xs leading-5 text-fg-2">
            Athenia does not fabricate audit records. Once Django exposes{" "}
            <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-fg">
              GET /api/admin/activity-logs/
            </code>
            , user changes, proposal approvals/rejections, and signal moderation events will stream here automatically.
          </p>
        </div>
      </div>
    </Surface>
  );
}
