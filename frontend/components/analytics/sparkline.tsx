import { cn } from "@/lib/utils";
import type { MasteryState } from "@/types/learning";

const STROKE_BY_STATE: Record<MasteryState, string> = {
  high: "var(--color-mastery-high)",
  developing: "var(--color-mastery-developing)",
  low: "var(--color-mastery-low)",
  unknown: "var(--color-mastery-unknown)",
};

export function ConceptSparkline({
  samples,
  state,
  width = 64,
  height = 22,
  className,
}: {
  samples: number[];
  state: MasteryState;
  width?: number;
  height?: number;
  className?: string;
}) {
  const padX = 3;
  const padY = 4;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  // Unknown or < 2 samples: render a neutral dashed midline — NEVER a zero line.
  if (state === "unknown" || samples.length < 2) {
    const midY = Math.round(height / 2);
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className={cn("shrink-0 overflow-visible", className)}
        aria-label="Insufficient observations for trend"
        role="img"
      >
        <line
          x1={padX}
          y1={midY}
          x2={width - padX}
          y2={midY}
          stroke="var(--color-fg-3)"
          strokeWidth={1.25}
          strokeDasharray="3 2.5"
        />
        <circle
          cx={width - padX}
          cy={midY}
          r={2.2}
          fill="var(--color-surface)"
          stroke="var(--color-fg-3)"
          strokeWidth={1.25}
        />
      </svg>
    );
  }

  const minVal = Math.min(35, ...samples);
  const maxVal = Math.max(96, ...samples);
  const span = Math.max(10, maxVal - minVal);

  const coords = samples.map((val, idx) => {
    const x = padX + (idx / (samples.length - 1)) * innerW;
    const y = padY + (1 - (val - minVal) / span) * innerH;
    return { x, y };
  });

  const pointsAttr = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const last = coords[coords.length - 1];
  const stroke = STROKE_BY_STATE[state];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn("shrink-0 overflow-visible", className)}
      aria-label={`Recent accuracy trend: ${samples.join("% to ")}%`}
      role="img"
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth={1.65}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pointsAttr}
      />
      <circle cx={last.x} cy={last.y} r={2.5} fill={stroke} />
    </svg>
  );
}
