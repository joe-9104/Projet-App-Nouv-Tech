"use client";

import { useMemo } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";
import { MASTERY_THRESHOLDS } from "@/lib/mastery";
import type { MasteryPoint } from "@/types/learning";

interface TrajectoryRow {
  week: string;
  mastery: number | null;
  observations: number;
  masteryDelta: number | null;
  obsDelta: number;
}

function TrajectoryTooltipContent({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const raw = payload[0]?.payload as TrajectoryRow | undefined;
  if (!raw) return null;

  return (
    <div className="min-w-[205px] rounded-lg border border-line bg-surface p-3 shadow-pop">
      <div className="flex items-center justify-between border-b border-line-subtle pb-1.5">
        <span className="font-mono text-xs font-semibold text-fg">{raw.week}</span>
        {raw.masteryDelta !== null && (
          <span
            className={
              raw.masteryDelta >= 0
                ? "font-mono text-[11px] font-medium text-success tabular"
                : "font-mono text-[11px] font-medium text-danger-ink tabular"
            }
          >
            {raw.masteryDelta >= 0 ? `+${raw.masteryDelta}%` : `${raw.masteryDelta}%`} vs prev
          </span>
        )}
      </div>

      <div className="mt-2 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-fg-2">
            <span className="size-2 rounded-full bg-ink" aria-hidden />
            Calibrated accuracy
          </span>
          <span className="font-mono font-semibold text-fg tabular">
            {raw.mastery !== null ? `${raw.mastery}%` : "Insufficient data"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-fg-2">
            <span className="size-2 rounded-xs bg-[#d8d8d3]" aria-hidden />
            Cumulative evidence
          </span>
          <span className="font-mono font-medium text-fg tabular">
            {raw.observations} obs{" "}
            {raw.obsDelta > 0 && (
              <span className="text-fg-3">(+{raw.obsDelta})</span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function MasteryTrajectoryChart({
  history,
}: {
  history: MasteryPoint[];
}) {
  const rows = useMemo<TrajectoryRow[]>(() => {
    return history.map((pt, idx) => {
      const prev = idx > 0 ? history[idx - 1] : null;
      const masteryDelta =
        pt.mastery !== null && prev && prev.mastery !== null
          ? pt.mastery - prev.mastery
          : null;
      const obsDelta = prev ? Math.max(0, pt.observations - prev.observations) : pt.observations;
      return {
        week: pt.week,
        mastery: pt.mastery,
        observations: pt.observations,
        masteryDelta,
        obsDelta,
      };
    });
  }, [history]);

  const calibratedPoints = history.filter((p) => p.mastery !== null);
  const firstMastery = calibratedPoints[0]?.mastery ?? null;
  const lastMastery = calibratedPoints[calibratedPoints.length - 1]?.mastery ?? null;
  const overallDelta =
    firstMastery !== null && lastMastery !== null ? lastMastery - firstMastery : null;
  const maxObs = Math.max(30, ...history.map((h) => h.observations));

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Longitudinal Calibration</p>
          <h2 className="text-[15px] font-semibold leading-6 text-fg">
            Mastery Trajectory Over Time
          </h2>
          <p className="mt-0.5 text-[13px] leading-5 text-fg-2">
            6-week calibrated accuracy alongside cumulative quiz &amp; workspace observations.
          </p>
        </div>

        {overallDelta !== null && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cfe6de] bg-success-bg px-2.5 py-1 font-mono text-xs font-medium text-success tabular">
            <TrendingUp className="size-3.5" aria-hidden />
            {overallDelta >= 0 ? `+${overallDelta}%` : `${overallDelta}%`} over 6 wks
          </span>
        )}
      </div>

      <div className="mt-4 h-[252px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={rows}
            margin={{ top: 12, right: 12, left: -12, bottom: 4 }}
          >
            <defs>
              <linearGradient id="atheniaMasteryFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f5b91b" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#f5b91b" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid
              stroke="#eeeeec"
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="week"
              axisLine={{ stroke: "#e5e5e2" }}
              tickLine={false}
              tick={{ fill: "#6a6e77", fontSize: 11, fontFamily: "var(--font-mono)" }}
              dy={6}
            />

            <YAxis
              yAxisId="mastery"
              domain={[40, 100]}
              ticks={[40, 55, 70, 80, 100]}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `${v}%`}
              tick={{ fill: "#6a6e77", fontSize: 11, fontFamily: "var(--font-mono)" }}
            />

            <YAxis
              yAxisId="obs"
              orientation="right"
              domain={[0, Math.ceil(maxObs * 1.35)]}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `${v}`}
              tick={{ fill: "#8e9199", fontSize: 10, fontFamily: "var(--font-mono)" }}
              width={34}
            />

            <ReferenceLine
              yAxisId="mastery"
              y={MASTERY_THRESHOLDS.high}
              stroke="#27866b"
              strokeDasharray="4 4"
              strokeOpacity={0.55}
            />

            <RechartsTooltip
              content={(props) => (
                <TrajectoryTooltipContent active={props.active} payload={props.payload} />
              )}
              cursor={{ stroke: "#d9a441", strokeWidth: 1, strokeDasharray: "3 3" }}
            />

            <Bar
              yAxisId="obs"
              dataKey="observations"
              name="Observations"
              fill="#ecece8"
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
            />

            <Area
              yAxisId="mastery"
              type="monotone"
              dataKey="mastery"
              name="Calibrated Accuracy"
              connectNulls
              stroke="#111214"
              strokeWidth={2.25}
              fill="url(#atheniaMasteryFill)"
              dot={(props) => {
                const { cx, cy, index } = props;
                if (typeof cx !== "number" || typeof cy !== "number") return null;
                const isLast = index === rows.length - 1;
                return (
                  <circle
                    key={`dot-${index}`}
                    cx={cx}
                    cy={cy}
                    r={isLast ? 5 : 3.5}
                    fill={isLast ? "#f5b91b" : "#111214"}
                    stroke={isLast ? "#111214" : "#ffffff"}
                    strokeWidth={isLast ? 2 : 1.5}
                  />
                );
              }}
              activeDot={{
                r: 5.5,
                fill: "#f5b91b",
                stroke: "#111214",
                strokeWidth: 2,
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Legend strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3 text-xs text-fg-2">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full bg-ink" aria-hidden />
            Calibrated accuracy (%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs bg-[#ecece8] border border-line" aria-hidden />
            Cumulative observations
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-3.5 border-t border-dashed border-success" aria-hidden />
            80% High mastery threshold
          </span>
        </div>
        <span className="font-mono text-[11px] text-fg-3">
          Excludes &lt; 3 obs concepts
        </span>
      </div>
    </div>
  );
}
