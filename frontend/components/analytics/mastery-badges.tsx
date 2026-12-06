import { cn } from "@/lib/utils";
import { CONFIDENCE_LABEL, MASTERY_META } from "@/lib/mastery";
import type { ConfidenceLevel, MasteryState } from "@/types/learning";

export function MasteryBadge({ state, className }: { state: MasteryState; className?: string }) {
  const m = MASTERY_META[state];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium", m.bg, m.ink, className)}>
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", state === "unknown" && "border border-dashed border-fg-3 !bg-transparent")}
        style={state === "unknown" ? undefined : { background: m.color }}
      />
      {m.label}
    </span>
  );
}

/** Confidence is evidence strength — drawn as 3 ticks, visually distinct from the mastery colour scale. */
export function ConfidenceMeter({ level, className }: { level: ConfidenceLevel; className?: string }) {
  const n = level === "high" ? 3 : level === "moderate" ? 2 : level === "low" ? 1 : 0;
  return (
    <span className={cn("inline-flex items-center gap-2 text-xs text-fg-2", className)} title={CONFIDENCE_LABEL[level]}>
      <span className="flex items-end gap-[3px]" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn("w-[3px] rounded-sm", i < n ? "bg-ink" : "bg-line")} style={{ height: 6 + i * 3 }} />
        ))}
      </span>
      <span>{CONFIDENCE_LABEL[level]}</span>
    </span>
  );
}
