import Link from "next/link";
import { ArrowUpRight, CheckCircle2, AlertTriangle } from "lucide-react";
import { ConceptSparkline } from "@/components/analytics/sparkline";
import type { EnrichedConcept } from "@/features/analytics/use-learner-model";
import { Badge } from "@/components/ui/badge";

export function StrongWeakLists({
  strongConcepts,
  weakConcepts,
}: {
  strongConcepts: EnrichedConcept[];
  weakConcepts: EnrichedConcept[];
}) {
  const topStrong = strongConcepts.slice(0, 5);
  const topWeak = weakConcepts.slice(0, 5);

  return (
    <section
      aria-label="Strong concepts versus priority weak concepts"
      className="grid grid-cols-1 gap-6 lg:grid-cols-2"
    >
      {/* Left: Verified Strong Concepts */}
      <div className="rounded-xl border border-line bg-surface shadow-xs overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line-subtle px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-success" aria-hidden />
              <h2 className="text-[15px] font-semibold leading-6 text-fg">
                Verified Strong Concepts
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-fg-2">
              Calibrated ≥ 80% accuracy — maintain via periodic retrieval checks.
            </p>
          </div>
          <Badge tone="success">{strongConcepts.length} solid</Badge>
        </div>

        {topStrong.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13px] text-fg-2">
            No concepts have reached ≥ 80% calibrated mastery for this filter yet.
          </p>
        ) : (
          <ul className="divide-y divide-line-subtle">
            {topStrong.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-canvas/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-medium text-fg-3">
                      {c.courseCode}
                    </span>
                    <Link
                      href={`/knowledge-map?concept=${encodeURIComponent(c.id)}`}
                      className="truncate text-[13.5px] font-medium text-fg hover:text-gold-ink hover:underline"
                    >
                      {c.name}
                    </Link>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-fg-2 tabular">
                    {c.observations} observations
                    {c.delta !== null && (
                      <span className="ml-2 text-success">
                        {c.delta >= 0 ? `+${c.delta}%` : `${c.delta}%`} trend
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-3.5 shrink-0">
                  <ConceptSparkline samples={c.recent} state={c.state} />
                  <span className="w-10 text-right font-mono text-[13px] font-semibold text-success tabular">
                    {c.accuracy}%
                  </span>
                  <Link
                    href={`/workspace/demo-cs229?concept=${encodeURIComponent(c.id)}`}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-fg-2 transition-colors hover:border-[#cfcfca] hover:bg-canvas hover:text-fg"
                  >
                    Review
                    <ArrowUpRight className="size-3" aria-hidden />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Right: Priority Weak Concepts */}
      <div className="rounded-xl border border-line bg-surface shadow-xs overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line-subtle px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-danger-ink" aria-hidden />
              <h2 className="text-[15px] font-semibold leading-6 text-fg">
                Priority Weak Concepts
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-fg-2">
              Ranked by lowest calibrated accuracy and strongest error evidence.
            </p>
          </div>
          <Badge tone="danger">{weakConcepts.length} need focus</Badge>
        </div>

        {topWeak.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13px] text-fg-2">
            No low or developing gaps recorded for this filter.
          </p>
        ) : (
          <ul className="divide-y divide-line-subtle">
            {topWeak.map((c) => {
              const isLow = c.state === "low";
              return (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-canvas/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-fg-3">
                        {c.courseCode}
                      </span>
                      <Link
                        href={`/knowledge-map?concept=${encodeURIComponent(c.id)}`}
                        className="truncate text-[13.5px] font-medium text-fg hover:text-gold-ink hover:underline"
                      >
                        {c.name}
                      </Link>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-fg-2 tabular">
                      {c.observations} observations ·{" "}
                      <span className={isLow ? "text-danger-ink" : "text-warning-ink"}>
                        {isLow ? "Low mastery" : "Developing"}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <ConceptSparkline samples={c.recent} state={c.state} />
                    <span
                      className={
                        isLow
                          ? "w-10 text-right font-mono text-[13px] font-semibold text-danger-ink tabular"
                          : "w-10 text-right font-mono text-[13px] font-semibold text-warning-ink tabular"
                      }
                    >
                      {c.accuracy}%
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/quizzes?courseId=${encodeURIComponent(c.courseId)}&conceptId=${encodeURIComponent(c.id)}`}
                        className="inline-flex h-7 items-center rounded-md bg-gold px-2.5 text-xs font-medium text-ink shadow-xs transition-colors hover:bg-[#ffc933]"
                      >
                        Practice
                      </Link>
                      <Link
                        href={`/workspace/demo-cs229?concept=${encodeURIComponent(c.id)}`}
                        className="inline-flex h-7 items-center rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-fg-2 transition-colors hover:bg-canvas hover:text-fg"
                      >
                        Review
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
