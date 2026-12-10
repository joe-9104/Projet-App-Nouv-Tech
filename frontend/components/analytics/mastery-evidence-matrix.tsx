"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { ConfidenceMeter, MasteryBadge } from "@/components/analytics/mastery-badges";
import type { EnrichedConcept } from "@/features/analytics/use-learner-model";
import { MASTERY_THRESHOLDS, MIN_OBSERVATIONS } from "@/lib/mastery";
import type { MasteryState } from "@/types/learning";

const DOT_FILL: Record<Exclude<MasteryState, "unknown">, string> = {
  high: "#27866b",
  developing: "#d49a37",
  low: "#c96b61",
};

interface PlottedConcept {
  concept: EnrichedConcept;
  cx: number;
  cy: number;
}

export function MasteryEvidenceMatrix({
  concepts,
}: {
  concepts: EnrichedConcept[];
}) {
  const router = useRouter();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // SVG layout geometry
  const W = 560;
  const H = 268;
  const M = { top: 18, right: 20, bottom: 38, left: 42 };
  const innerW = W - M.left - M.right;
  const innerH = H - M.top - M.bottom;

  const maxObs = Math.max(16, ...concepts.map((c) => c.observations + 1));

  const xScale = (obs: number) => M.left + (Math.min(obs, maxObs) / maxObs) * innerW;
  const yScale = (acc: number) => M.top + (1 - Math.max(0, Math.min(100, acc)) / 100) * innerH;

  const gateX = xScale(MIN_OBSERVATIONS);
  const y80 = yScale(MASTERY_THRESHOLDS.high);
  const y55 = yScale(MASTERY_THRESHOLDS.developing);

  const plotted = useMemo<PlottedConcept[]>(() => {
    const unknownList = concepts.filter((c) => c.state === "unknown");
    const calibratedList = concepts.filter((c) => c.state !== "unknown" && c.accuracy !== null);

    // Place unknown concepts in clean vertical slots inside the Uncalibrated Zone (x < 3)
    // NEVER on the 0% accuracy line!
    const unknownPts: PlottedConcept[] = unknownList.map((c, idx) => {
      const slotCount = Math.max(1, unknownList.length);
      const bandTop = M.top + 48;
      const bandBottom = M.top + innerH - 28;
      const cy =
        slotCount === 1
          ? (bandTop + bandBottom) / 2
          : bandTop + (idx / (slotCount - 1)) * (bandBottom - bandTop);
      // Keep cleanly inside left zone [0..2.3]
      const cx = M.left + 16 + (Math.min(c.observations, 2) / 2.6) * Math.max(24, gateX - M.left - 28);
      return { concept: c, cx, cy };
    });

    // Deterministic slight nudge if two calibrated points share identical (obs, accuracy)
    const seenCoords = new Map<string, number>();
    const calibratedPts: PlottedConcept[] = calibratedList.map((c) => {
      const key = `${c.observations}:${c.accuracy}`;
      const dupIdx = seenCoords.get(key) ?? 0;
      seenCoords.set(key, dupIdx + 1);
      const jitterX = dupIdx > 0 ? (dupIdx % 2 === 1 ? 5 : -5) : 0;
      return {
        concept: c,
        cx: xScale(c.observations) + jitterX,
        cy: yScale(c.accuracy ?? 50),
      };
    });

    return [...unknownPts, ...calibratedPts];
  }, [concepts, gateX, innerH, M.left, M.top, maxObs]);

  const activePoint = useMemo(
    () => plotted.find((p) => p.concept.id === hoveredId) ?? null,
    [plotted, hoveredId],
  );

  const xTicks = [0, MIN_OBSERVATIONS, 6, 10, 14].filter((t) => t <= maxObs);

  return (
    <div className="relative flex h-full flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Accuracy × Evidence Quadrant</p>
          <h2 className="text-[15px] font-semibold leading-6 text-fg">
            Mastery vs. Confidence Matrix
          </h2>
          <p className="mt-0.5 text-[13px] leading-5 text-fg-2">
            Separates uncalibrated concepts (&lt; {MIN_OBSERVATIONS} obs) from verified strengths and high-evidence gaps. Click any point to open in the Knowledge Map.
          </p>
        </div>
      </div>

      <div className="relative mt-4 w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[252px] w-full select-none overflow-visible"
          role="group"
          aria-label="Mastery versus observations scatter quadrant"
        >
          <defs>
            <pattern
              id="uncalibratedHatch"
              width="8"
              height="8"
              patternTransform="rotate(-45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="8" stroke="#e4e4e0" strokeWidth="3" />
            </pattern>
          </defs>

          {/* Right calibrated quadrant subtle tints */}
          <rect
            x={gateX}
            y={M.top}
            width={M.left + innerW - gateX}
            height={y80 - M.top}
            fill="#eaf5f1"
            fillOpacity={0.35}
          />
          <rect
            x={gateX}
            y={y80}
            width={M.left + innerW - gateX}
            height={y55 - y80}
            fill="#fdf6e7"
            fillOpacity={0.3}
          />
          <rect
            x={gateX}
            y={y55}
            width={M.left + innerW - gateX}
            height={M.top + innerH - y55}
            fill="#faeeed"
            fillOpacity={0.32}
          />

          {/* Left Uncalibrated / Unknown Zone (< 3 observations) */}
          <rect
            x={M.left}
            y={M.top}
            width={gateX - M.left}
            height={innerH}
            fill="url(#uncalibratedHatch)"
          />

          {/* Quadrant threshold hairlines (calibrated side only) */}
          <line
            x1={gateX}
            y1={y80}
            x2={M.left + innerW}
            y2={y80}
            stroke="#27866b"
            strokeOpacity={0.45}
            strokeDasharray="4 3"
          />
          <line
            x1={gateX}
            y1={y55}
            x2={M.left + innerW}
            y2={y55}
            stroke="#c96b61"
            strokeOpacity={0.45}
            strokeDasharray="4 3"
          />

          {/* Vertical confidence guide ticks at 6 & 10 obs */}
          {[6, 10].map((obsTick) =>
            obsTick <= maxObs ? (
              <line
                key={obsTick}
                x1={xScale(obsTick)}
                y1={M.top}
                x2={xScale(obsTick)}
                y2={M.top + innerH}
                stroke="#eeeeec"
                strokeWidth={1}
              />
            ) : null,
          )}

          {/* Outer plot frame */}
          <rect
            x={M.left}
            y={M.top}
            width={innerW}
            height={innerH}
            fill="none"
            stroke="#e5e5e2"
            rx={4}
          />

          {/* Vertical calibration gate at x = 3 observations */}
          <line
            x1={gateX}
            y1={M.top}
            x2={gateX}
            y2={M.top + innerH}
            stroke="#111214"
            strokeWidth={1.4}
            strokeDasharray="4 3"
          />

          {/* Zone watermarks */}
          <text
            x={(M.left + gateX) / 2}
            y={M.top + 15}
            textAnchor="middle"
            className="fill-fg-2 font-mono text-[9.5px] font-semibold uppercase tracking-wider"
          >
            Uncalibrated
          </text>
          <text
            x={(M.left + gateX) / 2}
            y={M.top + 27}
            textAnchor="middle"
            className="fill-fg-3 font-sans text-[9px]"
          >
            (&lt; 3 obs · no %)
          </text>

          <text
            x={M.left + innerW - 8}
            y={M.top + 15}
            textAnchor="end"
            className="fill-success font-mono text-[9.5px] font-medium uppercase tracking-wider"
          >
            Verified High (≥80%)
          </text>
          <text
            x={M.left + innerW - 8}
            y={y80 + 15}
            textAnchor="end"
            className="fill-warning-ink font-mono text-[9.5px] font-medium uppercase tracking-wider"
          >
            Developing (55–79%)
          </text>
          <text
            x={M.left + innerW - 8}
            y={M.top + innerH - 8}
            textAnchor="end"
            className="fill-danger-ink font-mono text-[9.5px] font-medium uppercase tracking-wider"
          >
            Priority Gaps (&lt;55%)
          </text>

          {/* Y-axis labels (apply to calibrated zone) */}
          {[100, 80, 55, 25, 0].map((val) => (
            <text
              key={val}
              x={M.left - 7}
              y={yScale(val) + 3.5}
              textAnchor="end"
              className="fill-fg-2 font-mono text-[10px] tabular"
            >
              {val}%
            </text>
          ))}

          {/* X-axis ticks */}
          {xTicks.map((obs) => (
            <g key={obs} transform={`translate(${xScale(obs)}, ${M.top + innerH})`}>
              <line y1={0} y2={4} stroke="#d4d4d0" />
              <text
                y={16}
                textAnchor="middle"
                className={
                  obs === MIN_OBSERVATIONS
                    ? "fill-fg font-mono text-[10px] font-semibold"
                    : "fill-fg-2 font-mono text-[10px]"
                }
              >
                {obs === MIN_OBSERVATIONS ? `${MIN_OBSERVATIONS} (gate)` : `${obs}`}
              </text>
            </g>
          ))}

          <text
            x={M.left + innerW / 2}
            y={H - 4}
            textAnchor="middle"
            className="fill-fg-3 font-sans text-[11px] font-medium"
          >
            Observations recorded (Evidence / Confidence) →
          </text>

          {/* Plotted concept points */}
          {plotted.map(({ concept, cx, cy }) => {
            const isHovered = hoveredId === concept.id;
            const isUnknown = concept.state === "unknown";
            const label = isUnknown
              ? `${concept.name} (${concept.courseCode}): Unknown mastery, ${concept.observations} observations recorded. Press Enter to inspect in Knowledge Map.`
              : `${concept.name} (${concept.courseCode}): ${concept.accuracy}% accuracy across ${concept.observations} observations. Press Enter to inspect in Knowledge Map.`;

            return (
              <g
                key={concept.id}
                transform={`translate(${cx}, ${cy})`}
                role="link"
                tabIndex={0}
                aria-label={label}
                onMouseEnter={() => setHoveredId(concept.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === concept.id ? null : prev))}
                onFocus={() => setHoveredId(concept.id)}
                onBlur={() => setHoveredId((prev) => (prev === concept.id ? null : prev))}
                onClick={() => router.push(`/knowledge-map?concept=${encodeURIComponent(concept.id)}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/knowledge-map?concept=${encodeURIComponent(concept.id)}`);
                  }
                }}
                className="cursor-pointer outline-none"
              >
                {/* Larger invisible hit target for touch & pointer accessibility */}
                <circle r={13} fill="transparent" />

                {isHovered && (
                  <circle
                    r={10.5}
                    fill="#f5b91b"
                    fillOpacity={0.28}
                    stroke="#f5b91b"
                    strokeWidth={1.6}
                  />
                )}

                {isUnknown ? (
                  <>
                    <circle
                      r={6.2}
                      fill="#ffffff"
                      stroke={isHovered ? "#111214" : "#6a6e77"}
                      strokeWidth={1.6}
                      strokeDasharray="2.5 2"
                    />
                    <text
                      y={3}
                      textAnchor="middle"
                      className="pointer-events-none fill-fg-2 font-mono text-[8.5px] font-semibold"
                    >
                      ?
                    </text>
                  </>
                ) : (
                  <circle
                    r={isHovered ? 6.8 : 5.8}
                    fill={concept.state === "unknown" ? "#ffffff" : DOT_FILL[concept.state]}
                    stroke="#ffffff"
                    strokeWidth={1.6}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating hover/focus inspector card */}
        {activePoint && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 right-2 z-20 w-64 rounded-lg border border-line bg-surface/95 p-3 shadow-pop backdrop-blur-xs animate-fade-in"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium text-fg-2">
                {activePoint.concept.courseCode}
              </span>
              <MasteryBadge state={activePoint.concept.state} />
            </div>
            <p className="mt-1 truncate text-[13px] font-semibold text-fg">
              {activePoint.concept.name}
            </p>
            <div className="mt-2 flex items-center justify-between border-t border-line-subtle pt-2 text-xs">
              <span className="text-fg-2">Accuracy</span>
              <span className="font-mono font-semibold text-fg tabular">
                {activePoint.concept.accuracy !== null
                  ? `${activePoint.concept.accuracy}%`
                  : "— (Insufficient data)"}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs">
              <span className="text-fg-2">
                {activePoint.concept.observations} obs
              </span>
              <ConfidenceMeter level={activePoint.concept.confidence} />
            </div>
            <p className="mt-2 inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-gold-ink">
              Click to open in Knowledge Map
              <ArrowUpRight className="size-3" aria-hidden />
            </p>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3 text-xs text-fg-2">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-mastery-high" aria-hidden />
            High
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-mastery-developing" aria-hidden />
            Developing
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-mastery-low" aria-hidden />
            Low
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full border border-dashed border-fg-2 bg-surface" aria-hidden />
            Unknown (&lt; 3 obs)
          </span>
        </div>
        <span className="font-mono text-[11px] text-fg-3">
          Click point → Atlas
        </span>
      </div>
    </div>
  );
}
