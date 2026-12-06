"use client";

import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MasteryPoint } from "@/types/learning";

export interface TrajectoryDatum {
  week: string;
  mastery: number;
  observations: number;
}

function CustomTrajectoryTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload as TrajectoryDatum | undefined;
  if (!point) return null;

  const band =
    point.mastery >= 80 ? "High mastery (≥80%)" : point.mastery >= 55 ? "Developing (55–79%)" : "Low (<55%)";

  return (
    <div className="rounded-lg border border-ink/15 bg-ink px-3 py-2.5 text-xs text-white shadow-pop">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-1.5 font-mono text-[11px]">
        <span className="font-semibold text-gold">{label}</span>
        <span className="text-side-muted">{band}</span>
      </div>
      <div className="mt-2 space-y-1 font-mono text-[11px] tabular">
        <div className="flex items-center justify-between gap-5">
          <span className="text-side-muted">Demonstrated accuracy</span>
          <span className="font-semibold text-white">{point.mastery}%</span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="text-side-muted">Cumulative evidence</span>
          <span className="text-side-text">{point.observations} obs</span>
        </div>
      </div>
    </div>
  );
}

export default function MasteryTrajectoryChart({ data }: { data: MasteryPoint[] }) {
  const safeData: TrajectoryDatum[] = data.map((d) => ({
    week: d.week,
    mastery: d.mastery ?? 0,
    observations: d.observations,
  }));

  return (
    <div className="h-[272px] w-full sm:h-[300px]" role="img" aria-label="Mastery accuracy and cumulative observations over six weeks">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={safeData} margin={{ top: 14, right: 12, left: -16, bottom: 2 }}>
          <defs>
            <linearGradient id="atheniaMasteryFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5B91B" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#F5B91B" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid stroke="#E5E5E2" strokeDasharray="3 3" vertical={false} />

          <XAxis
            dataKey="week"
            axisLine={{ stroke: "#E5E5E2" }}
            tickLine={false}
            tick={{ fill: "#6A6E77", fontSize: 11, fontFamily: "var(--font-mono)" }}
            dy={6}
          />

          <YAxis
            yAxisId="mastery"
            domain={[35, 100]}
            ticks={[40, 55, 70, 80, 95]}
            tickFormatter={(v: number) => `${v}%`}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#6A6E77", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />

          <YAxis
            yAxisId="obs"
            orientation="right"
            domain={[0, 180]}
            hide
          />

          <ReferenceLine
            yAxisId="mastery"
            y={80}
            stroke="#27866B"
            strokeDasharray="4 4"
            strokeOpacity={0.65}
          />
          <ReferenceLine
            yAxisId="mastery"
            y={55}
            stroke="#D49A37"
            strokeDasharray="4 4"
            strokeOpacity={0.55}
          />

          <Tooltip
            content={(props) => (
              <CustomTrajectoryTooltip
                active={props.active}
                payload={props.payload}
                label={props.label}
              />
            )}
            cursor={{ stroke: "#111214", strokeOpacity: 0.14 }}
          />

          <Bar
            yAxisId="obs"
            dataKey="observations"
            barSize={20}
            fill="#111214"
            fillOpacity={0.08}
            radius={[4, 4, 0, 0]}
          />

          <Area
            yAxisId="mastery"
            type="monotone"
            dataKey="mastery"
            stroke="#111214"
            strokeWidth={2.2}
            fill="url(#atheniaMasteryFill)"
            dot={{ r: 3.5, fill: "#FFFFFF", stroke: "#111214", strokeWidth: 2 }}
            activeDot={{ r: 5, fill: "#F5B91B", stroke: "#111214", strokeWidth: 2 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
