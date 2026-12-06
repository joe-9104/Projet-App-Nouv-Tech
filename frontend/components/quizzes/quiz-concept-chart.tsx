"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import type { ConceptPerformanceRow } from "@/features/quizzes/quiz-store";
import { CONFIDENCE_LABEL, MASTERY_META, MASTERY_THRESHOLDS, MIN_OBSERVATIONS } from "@/lib/mastery";
import type { MasteryState } from "@/types/learning";

interface ChartDatum {
  conceptId: string;
  conceptName: string;
  shortLabel: string;
  chartValue: number;
  sessionAccuracy: number;
  correct: number;
  total: number;
  cumulativeObservations: number;
  cumulativeAccuracy: number | null;
  mastery: MasteryState;
  confidenceLabel: string;
  insufficientObservations: boolean;
}

const MASTERY_HEX: Record<MasteryState, string> = {
  high: "#27866b",
  developing: "#d49a37",
  low: "#c96b61",
  unknown: "#b9bcc3",
};

function truncateLabel(text: string, max = 22): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function ConceptBarShape(props: BarShapeProps) {
  const { x, y, width, height, payload } = props;
  const row = payload as ChartDatum | undefined;
  if (!row || typeof x !== "number" || typeof y !== "number" || height <= 0) {
    return null;
  }

  const radius = Math.min(5, height / 2);

  // Unknown (< 3 total observations): NEVER draw as a 0% bar — render hollow dashed frame
  if (row.insufficientObservations || row.mastery === "unknown") {
    const safeWidth = Math.max(width, 28);
    return (
      <g>
        <rect
          x={x}
          y={y}
          width={safeWidth}
          height={height}
          rx={radius}
          ry={radius}
          fill="url(#atheniaUnknownHatch)"
          stroke="#b9bcc3"
          strokeWidth={1.25}
          strokeDasharray="4 3"
        />
        {safeWidth >= 90 && (
          <text
            x={x + 10}
            y={y + height / 2 + 3.5}
            fill="#6a6e77"
            fontSize={10}
            fontFamily="var(--font-mono)"
          >
            Unknown (&lt;{MIN_OBSERVATIONS} obs)
          </text>
        )}
      </g>
    );
  }

  const barWidth = Math.max(width, row.sessionAccuracy === 0 ? 6 : 10);
  const fill = MASTERY_HEX[row.mastery];

  return (
    <rect
      x={x}
      y={y}
      width={barWidth}
      height={height}
      rx={radius}
      ry={radius}
      fill={fill}
      fillOpacity={row.sessionAccuracy === 0 ? 0.35 : 0.92}
    />
  );
}

function ConceptTooltipContent({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload as ChartDatum | undefined;
  if (!row) return null;

  const meta = MASTERY_META[row.mastery];

  return (
    <div className="min-w-[230px] rounded-lg border border-line bg-surface p-3 shadow-pop">
      <div className="flex items-start justify-between gap-3 border-b border-line-subtle pb-2">
        <span className="text-xs font-semibold text-fg">{row.conceptName}</span>
        <span className="shrink-0 font-mono text-[11px] font-semibold text-fg-2 tabular">
          {row.correct}/{row.total} quiz
        </span>
      </div>

      <div className="mt-2 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="text-fg-2">This quiz</span>
          <span className="font-mono font-semibold text-fg tabular">
            {row.sessionAccuracy}% ({row.correct}/{row.total})
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-fg-2">Mastery state</span>
          <span className="font-medium text-fg">
            {row.insufficientObservations
              ? "Unknown — insufficient obs"
              : `${meta.label}${row.cumulativeAccuracy !== null ? ` (${row.cumulativeAccuracy}%)` : ""}`}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-fg-2">Evidence depth</span>
          <span className="font-mono text-[11px] text-fg-2 tabular">
            {row.cumulativeObservations} obs · {row.confidenceLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function QuizConceptChart({ rows }: { rows: ConceptPerformanceRow[] }) {
  const data = useMemo<ChartDatum[]>(() => {
    return rows.map((row) => ({
      conceptId: row.conceptId,
      conceptName: row.conceptName,
      shortLabel: truncateLabel(row.conceptName, 22),
      // Unknown concepts render a full-track dashed hollow frame rather than a misleading 0 bar
      chartValue: row.insufficientObservations ? 100 : row.sessionAccuracy,
      sessionAccuracy: row.sessionAccuracy,
      correct: row.correct,
      total: row.total,
      cumulativeObservations: row.cumulativeObservations,
      cumulativeAccuracy: row.cumulativeAccuracy,
      mastery: row.mastery,
      confidenceLabel: CONFIDENCE_LABEL[row.confidence],
      insufficientObservations: row.insufficientObservations,
    }));
  }, [rows]);

  const chartHeight = Math.max(210, data.length * 46 + 34);

  return (
    <div className="w-full">
      <div style={{ height: chartHeight }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 8, right: 20, left: 6, bottom: 8 }}
            barCategoryGap="28%"
          >
            <defs>
              <pattern
                id="atheniaUnknownHatch"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="8" height="8" fill="#f7f7f5" />
                <line x1="0" y1="0" x2="0" y2="8" stroke="#d4d6db" strokeWidth="2" />
              </pattern>
            </defs>

            <CartesianGrid
              stroke="#eeeeec"
              strokeDasharray="3 3"
              horizontal={false}
            />

            <XAxis
              type="number"
              domain={[0, 100]}
              ticks={[0, 25, 50, 80, 100]}
              axisLine={{ stroke: "#e5e5e2" }}
              tickLine={false}
              tickFormatter={(v: number) => `${v}%`}
              tick={{ fill: "#6a6e77", fontSize: 11, fontFamily: "var(--font-mono)" }}
            />

            <YAxis
              type="category"
              dataKey="shortLabel"
              width={148}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#191a1d", fontSize: 12 }}
            />

            <ReferenceLine
              x={MASTERY_THRESHOLDS.high}
              stroke="#27866b"
              strokeDasharray="4 4"
              strokeOpacity={0.6}
            />

            <RechartsTooltip
              cursor={{ fill: "rgb(245 185 27 / 0.08)" }}
              content={(props) => (
                <ConceptTooltipContent active={props.active} payload={props.payload} />
              )}
            />

            <Bar
              dataKey="chartValue"
              name="Session score"
              maxBarSize={22}
              shape={ConceptBarShape}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Legend honoring the 4-state learner model */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line-subtle pt-3 text-[11px] text-fg-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-xs bg-mastery-high" aria-hidden />
          High mastery (≥80%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-xs bg-mastery-developing" aria-hidden />
          Developing (55–79%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-xs bg-mastery-low" aria-hidden />
          Low (&lt;55%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-xs border border-dashed border-mastery-unknown bg-canvas"
            aria-hidden
          />
          Unknown (&lt;{MIN_OBSERVATIONS} obs)
        </span>
      </div>
    </div>
  );
}
