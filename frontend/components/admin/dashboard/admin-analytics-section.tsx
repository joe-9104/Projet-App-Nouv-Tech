"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, ShieldCheck, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Surface } from "@/components/ui/surface";
import type { AdminUserDto } from "@/features/admin/admin-users.api";
import type { BackendConcept, BackendConceptProposal } from "@/features/concepts/concepts.api";
import { cn } from "@/lib/utils";

export interface AdminAnalyticsSectionProps {
  users: AdminUserDto[] | undefined;
  usersLoading: boolean;
  usersError: boolean;
  onRetryUsers: () => void;

  concepts: BackendConcept[] | undefined;
  conceptsLoading: boolean;
  conceptsError: boolean;
  onRetryConcepts: () => void;

  proposals: BackendConceptProposal[] | undefined;
  proposalsLoading: boolean;
  proposalsError: boolean;
  onRetryProposals: () => void;
}

const MODERATION_META = {
  approved: { label: "Approved", color: "#27866B", dotClass: "bg-success", pillTone: "success" as const },
  pending: { label: "Pending", color: "#D49A37", dotClass: "bg-warning", pillTone: "warning" as const },
  rejected: { label: "Rejected", color: "#C96B61", dotClass: "bg-danger", pillTone: "danger" as const },
};

function formatShortDay(isoDay: string): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  if (!y || !m || !d) return isoDay;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(
    new Date(y, m - 1, d),
  );
}

function CustomAreaTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; payload?: { newUsers?: number } }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const total = payload[0]?.value ?? 0;
  const added = payload[0]?.payload?.newUsers ?? 0;
  return (
    <div className="rounded-lg border border-graphite bg-ink px-3 py-2 text-xs text-white shadow-md">
      <p className="font-mono text-[10px] uppercase tracking-wider text-white/60">{label}</p>
      <p className="mt-1 font-mono text-sm font-semibold tabular text-white">
        {total} {total === 1 ? "account" : "accounts"}
      </p>
      {added > 0 && (
        <p className="mt-0.5 font-mono text-[11px] text-gold">+{added} new registered</p>
      )}
    </div>
  );
}

function CustomPieTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; payload?: { pct?: number } }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0];
  return (
    <div className="rounded-lg border border-graphite bg-ink px-3 py-2 text-xs text-white shadow-md">
      <p className="font-medium text-white">{entry.name}</p>
      <p className="mt-0.5 font-mono text-[11px] tabular text-gold">
        {entry.value} ({entry.payload?.pct ?? 0}%)
      </p>
    </div>
  );
}

export function AdminAnalyticsSection({
  users,
  usersLoading,
  usersError,
  onRetryUsers,
  concepts,
  conceptsLoading,
  conceptsError,
  onRetryConcepts,
  proposals,
  proposalsLoading,
  proposalsError,
  onRetryProposals,
}: AdminAnalyticsSectionProps) {
  const prefersReduced = useReducedMotion();

  // A. Real User Registrations over time (smooth area curve; anchors prior day at 0 if all accounts joined on 1 day)
  const { userTrendData, activeUsersCount, latestDayAdded } = useMemo(() => {
    if (!users || users.length === 0) {
      return { userTrendData: [], activeUsersCount: 0, latestDayAdded: 0 };
    }
    const byDay = new Map<string, number>();
    let activeCount = 0;
    for (const u of users) {
      if (u.is_active) activeCount += 1;
      if (!u.date_joined) continue;
      const d = new Date(u.date_joined);
      if (Number.isNaN(d.getTime())) continue;
      const key = d.toISOString().slice(0, 10);
      byDay.set(key, (byDay.get(key) ?? 0) + 1);
    }

    const sortedKeys = Array.from(byDay.keys()).sort();
    if (sortedKeys.length === 0) {
      return { userTrendData: [], activeUsersCount: activeCount, latestDayAdded: 0 };
    }

    const points: Array<{ date: string; newUsers: number; totalUsers: number }> = [];

    // Anchor baseline the day before the first registration so a 1-day dataset draws a real trajectory
    if (sortedKeys.length === 1) {
      const [y, m, d] = sortedKeys[0].split("-").map(Number);
      const prev = new Date(y, m - 1, d - 1);
      const prevIso = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}-${String(prev.getDate()).padStart(2, "0")}`;
      points.push({ date: formatShortDay(prevIso), newUsers: 0, totalUsers: 0 });
    }

    let cumulative = 0;
    for (const day of sortedKeys) {
      const added = byDay.get(day) ?? 0;
      cumulative += added;
      points.push({
        date: formatShortDay(day),
        newUsers: added,
        totalUsers: cumulative,
      });
    }

    const lastDay = sortedKeys[sortedKeys.length - 1];
    return {
      userTrendData: points,
      activeUsersCount: activeCount,
      latestDayAdded: byDay.get(lastDay) ?? 0,
    };
  }, [users]);

  // B. Real Concept Distribution (ranked horizontal bar list — zero truncated labels!)
  const { topConcepts, maxQuestions, totalLinkedQuestions } = useMemo(() => {
    if (!concepts || concepts.length === 0) {
      return { topConcepts: [], maxQuestions: 1, totalLinkedQuestions: 0 };
    }
    const sorted = [...concepts].sort((a, b) => b.question_count - a.question_count);
    const totalQ = sorted.reduce((acc, c) => acc + c.question_count, 0);
    const top = sorted.slice(0, 6);
    const maxQ = Math.max(1, top[0]?.question_count ?? 1);
    return { topConcepts: top, maxQuestions: maxQ, totalLinkedQuestions: totalQ };
  }, [concepts]);

  // C. Real Moderation Overview (pending / approved / rejected from proposals)
  const { moderationRows, activePieData, totalProposals, approvalRate } = useMemo(() => {
    const counts = { approved: 0, pending: 0, rejected: 0 };
    for (const p of proposals ?? []) {
      if (p.status === "approved") counts.approved += 1;
      else if (p.status === "pending") counts.pending += 1;
      else if (p.status === "rejected") counts.rejected += 1;
    }
    const total = counts.approved + counts.pending + counts.rejected;
    const decided = counts.approved + counts.rejected;
    const rate = decided > 0 ? Math.round((counts.approved / decided) * 100) : null;

    const rows = (["approved", "pending", "rejected"] as const).map((key) => ({
      key,
      name: MODERATION_META[key].label,
      value: counts[key],
      pct: total > 0 ? Math.round((counts[key] / total) * 100) : 0,
      color: MODERATION_META[key].color,
      dotClass: MODERATION_META[key].dotClass,
    }));

    return {
      moderationRows: rows,
      activePieData: rows.filter((r) => r.value > 0),
      totalProposals: total,
      approvalRate: rate,
    };
  }, [proposals]);

  return (
    <section aria-label="Platform Analytics" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* A. User Activity — Smooth Area Growth Chart */}
      <Surface className="flex flex-col justify-between overflow-hidden p-5 sm:p-6 lg:col-span-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="eyebrow text-[10px]">User Activity</p>
              <h2 className="mt-1 text-[15px] font-semibold tracking-tight text-fg">
                Account Growth
              </h2>
            </div>
            {!usersLoading && !usersError && users && (
              <Badge tone="gold" className="font-mono text-[10px] tabular">
                {activeUsersCount} active
              </Badge>
            )}
          </div>

          {!usersLoading && !usersError && users && (
            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="font-mono text-2xl font-semibold tracking-tight tabular text-fg">
                {users.length.toLocaleString()}
              </span>
              <span className="text-xs text-fg-2">
                total accounts
                {latestDayAdded > 0 && (
                  <span className="ml-1.5 font-mono text-[11px] font-medium text-success">
                    +{latestDayAdded} latest day
                  </span>
                )}
              </span>
            </div>
          )}
        </div>

        <div className="mt-5 flex-1">
          {usersLoading ? (
            <Skeleton className="h-[205px] w-full rounded-lg" />
          ) : usersError ? (
            <ErrorState
              className="py-8"
              title="Could not load user activity"
              description="Retry fetching /api/auth/admin/users/."
              onRetry={onRetryUsers}
            />
          ) : userTrendData.length === 0 ? (
            <EmptyState
              compact
              icon={TrendingUp}
              title="No registration history yet"
              description="User growth appears here as accounts are created."
            />
          ) : (
            <div className="h-[205px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={userTrendData} margin={{ top: 10, right: 10, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="atheniaGoldArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F5B91B" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="#F5B91B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 4" stroke="#EEEEEC" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#737780" }}
                    axisLine={false}
                    tickLine={false}
                    dy={6}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#737780" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<CustomAreaTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="totalUsers"
                    stroke="#111214"
                    strokeWidth={2.2}
                    fill="url(#atheniaGoldArea)"
                    dot={{ r: 4, fill: "#F5B91B", stroke: "#111214", strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: "#F5B91B", stroke: "#111214", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </Surface>

      {/* B. Concept Catalog — Ranked Horizontal Distribution Bars */}
      <Surface className="flex flex-col justify-between overflow-hidden p-5 sm:p-6 lg:col-span-5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="eyebrow text-[10px]">Concept Catalog</p>
              <h2 className="mt-1 text-[15px] font-semibold tracking-tight text-fg">
                Top Mapped Concepts
              </h2>
            </div>
            {!conceptsLoading && !conceptsError && concepts && (
              <span className="font-mono text-[11px] tabular text-fg-3">
                {totalLinkedQuestions} total links
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-fg-2">
            Most-referenced pedagogical concepts ranked by linked quiz questions.
          </p>
        </div>

        <div className="mt-5 flex-1">
          {conceptsLoading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-9 w-full rounded-lg" />
              ))}
            </div>
          ) : conceptsError ? (
            <ErrorState
              className="py-8"
              title="Could not load concept catalog"
              description="Retry fetching /api/learning/concepts/."
              onRetry={onRetryConcepts}
            />
          ) : topConcepts.length === 0 ? (
            <EmptyState
              compact
              icon={BarChart3}
              title="No concepts registered yet"
              description="Approve LLM proposals or add concepts to populate catalog distribution."
            />
          ) : (
            <ul className="space-y-3">
              {topConcepts.map((concept, idx) => {
                const widthPct =
                  concept.question_count > 0
                    ? Math.max(8, Math.round((concept.question_count / maxQuestions) * 100))
                    : 0;
                const sharePct =
                  totalLinkedQuestions > 0
                    ? Math.round((concept.question_count / totalLinkedQuestions) * 100)
                    : 0;

                return (
                  <li key={concept.id} className="group space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "flex size-5 shrink-0 items-center justify-center rounded font-mono text-[10px] font-semibold tabular",
                            idx === 0
                              ? "bg-ink text-gold"
                              : "bg-surface-2 text-fg-2",
                          )}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className="truncate text-[12.5px] font-medium text-fg group-hover:text-ink"
                          title={concept.nom}
                        >
                          {concept.nom}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-baseline gap-1.5 font-mono text-[11px] tabular">
                        <span className="font-semibold text-fg">
                          {concept.question_count} Q{concept.question_count === 1 ? "" : "s"}
                        </span>
                        {totalLinkedQuestions > 0 && (
                          <span className="text-[10px] text-fg-3">({sharePct}%)</span>
                        )}
                      </div>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                      <motion.div
                        className={cn(
                          "h-full rounded-full",
                          idx === 0 ? "bg-gold" : idx < 3 ? "bg-champagne" : "bg-ink/70",
                        )}
                        initial={prefersReduced ? { width: `${widthPct}%` } : { width: 0 }}
                        animate={{ width: `${widthPct}%` }}
                        transition={{
                          duration: 0.55,
                          delay: idx * 0.05,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Surface>

      {/* C. Moderation Overview — Donut Ring + Percentage Breakdown */}
      <Surface className="flex flex-col justify-between overflow-hidden p-5 sm:p-6 lg:col-span-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="eyebrow text-[10px]">Moderation</p>
              <h2 className="mt-1 text-[15px] font-semibold tracking-tight text-fg">
                Proposal Status
              </h2>
            </div>
            {approvalRate !== null && !proposalsLoading && !proposalsError && (
              <Badge tone="success" className="font-mono text-[10px] tabular">
                {approvalRate}% approved
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-fg-2">
            LLM concept moderation outcomes.
          </p>
        </div>

        <div className="mt-4 flex flex-1 flex-col justify-between">
          {proposalsLoading ? (
            <Skeleton className="h-[220px] w-full rounded-lg" />
          ) : proposalsError ? (
            <ErrorState
              className="py-8"
              title="Could not load proposals"
              description="Retry fetching /api/learning/proposals/."
              onRetry={onRetryProposals}
            />
          ) : activePieData.length === 0 ? (
            <EmptyState
              compact
              icon={ShieldCheck}
              title="No proposals recorded"
              description="LLM concept proposals appear here once quizzes generate new candidate terms."
            />
          ) : (
            <>
              <div className="relative mx-auto h-[164px] w-full max-w-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activePieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={72}
                      paddingAngle={4}
                      cornerRadius={6}
                      strokeWidth={0}
                    >
                      {activePieData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-semibold leading-none tabular text-fg">
                    {totalProposals}
                  </span>
                  <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-fg-3">
                    Proposals
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-line-subtle pt-3.5">
                {moderationRows.map((row) => (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-medium text-fg-2">
                        <span className={cn("size-2 rounded-full", row.dotClass)} aria-hidden />
                        {row.name}
                      </span>
                      <span className="font-mono tabular text-fg">
                        <strong className="font-semibold">{row.value}</strong>
                        <span className="ml-1.5 text-[10px] text-fg-3">{row.pct}%</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </Surface>
    </section>
  );
}
