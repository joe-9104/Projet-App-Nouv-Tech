"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BookOpenText,
  Link2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AdminAnalyticsSection } from "@/components/admin/dashboard/admin-analytics-section";
import { AdminDashboardHeader } from "@/components/admin/dashboard/admin-dashboard-header";
import { AdminDataQualitySection } from "@/components/admin/dashboard/admin-data-quality-section";
import { AdminKpiGrid, type AdminKpiItem } from "@/components/admin/dashboard/admin-kpi-grid";
import { AdminPendingModeration } from "@/components/admin/dashboard/admin-pending-moderation";
import { AdminQuickActions } from "@/components/admin/dashboard/admin-quick-actions";
import { AdminRecentActivity } from "@/components/admin/dashboard/admin-recent-activity";
import { Enter } from "@/components/motion";
import { adminUsersApi } from "@/features/admin/admin-users.api";
import { conceptsApi } from "@/features/concepts/concepts.api";

export function AdminDashboardView() {
  const qc = useQueryClient();
  const [manualRefreshTime, setManualRefreshTime] = useState<Date | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin", "users", "summary"],
    queryFn: () => adminUsersApi.list(),
    staleTime: 20_000,
    retry: false,
  });

  const conceptsQuery = useQuery({
    queryKey: ["learning", "concepts", "summary"],
    queryFn: () => conceptsApi.listConcepts({ page_size: 100 }),
    staleTime: 20_000,
    retry: false,
  });

  const proposalsQuery = useQuery({
    queryKey: ["learning", "proposals", "all", "summary"],
    queryFn: () => conceptsApi.listProposals(),
    staleTime: 15_000,
    retry: false,
  });

  const mappingsQuery = useQuery({
    queryKey: ["learning", "question-concepts", "summary"],
    queryFn: () => conceptsApi.listQuestionConcepts(),
    staleTime: 20_000,
    retry: false,
  });

  const rejectedQuery = useQuery({
    queryKey: ["learning", "rejected-observations", "summary"],
    queryFn: () => conceptsApi.listRejectedObservations(),
    staleTime: 20_000,
    retry: false,
  });

  const isRefreshing =
    usersQuery.isFetching ||
    conceptsQuery.isFetching ||
    proposalsQuery.isFetching ||
    mappingsQuery.isFetching ||
    rejectedQuery.isFetching;

  const lastUpdatedAt = useMemo(() => {
    const timestamps = [
      usersQuery.dataUpdatedAt,
      conceptsQuery.dataUpdatedAt,
      proposalsQuery.dataUpdatedAt,
      mappingsQuery.dataUpdatedAt,
      rejectedQuery.dataUpdatedAt,
      manualRefreshTime?.getTime() ?? 0,
    ].filter((t) => t > 0);
    if (timestamps.length === 0) return null;
    return new Date(Math.max(...timestamps));
  }, [
    conceptsQuery.dataUpdatedAt,
    manualRefreshTime,
    mappingsQuery.dataUpdatedAt,
    proposalsQuery.dataUpdatedAt,
    rejectedQuery.dataUpdatedAt,
    usersQuery.dataUpdatedAt,
  ]);

  const handleRefreshAll = useCallback(() => {
    setManualRefreshTime(new Date());
    void usersQuery.refetch();
    void conceptsQuery.refetch();
    void proposalsQuery.refetch();
    void mappingsQuery.refetch();
    void rejectedQuery.refetch();
  }, [conceptsQuery, mappingsQuery, proposalsQuery, rejectedQuery, usersQuery]);

  const handleModerated = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["learning"] });
    void proposalsQuery.refetch();
    void conceptsQuery.refetch();
    void mappingsQuery.refetch();
  }, [conceptsQuery, mappingsQuery, proposalsQuery, qc]);

  const users = usersQuery.data?.users;
  const activeUsersCount = (users ?? []).filter((u) => u.is_active).length;
  const staffCount = (users ?? []).filter((u) => u.is_staff || u.is_superuser).length;

  const proposals = proposalsQuery.data?.proposals;
  const pendingCount = (proposals ?? []).filter((p) => p.status === "pending").length;

  const mappings = mappingsQuery.data?.question_concepts;
  const llmMappingsCount = (mappings ?? []).filter((m) => m.source === "llm").length;

  const rejected = rejectedQuery.data?.rejected_observations;
  const rejectedCount = rejected?.length ?? 0;

  const kpiItems: AdminKpiItem[] = [
    {
      id: "users",
      title: "Users",
      value: users ? users.length : null,
      subtitle: users
        ? `${activeUsersCount} active · ${staffCount} admin${staffCount === 1 ? "" : "s"}`
        : "Registered platform accounts",
      href: "/admin/users",
      cta: "Manage users",
      icon: Users,
      isLoading: usersQuery.isLoading,
      isError: usersQuery.isError,
    },
    {
      id: "concepts",
      title: "Concept Catalog",
      value: conceptsQuery.data ? conceptsQuery.data.count : null,
      subtitle: "Canonical pedagogical concepts",
      href: "/concepts",
      cta: "Open catalog",
      icon: BookOpenText,
      isLoading: conceptsQuery.isLoading,
      isError: conceptsQuery.isError,
    },
    {
      id: "proposals",
      title: "Pending Proposals",
      value: proposals ? pendingCount : null,
      subtitle: "LLM concepts awaiting review",
      href: "/concepts/proposals",
      cta: "Moderate proposals",
      icon: ShieldCheck,
      isLoading: proposalsQuery.isLoading,
      isError: proposalsQuery.isError,
      highlightTone: pendingCount > 0 ? "warning" : "default",
      indicatorLabel: pendingCount > 0 ? "Action needed" : undefined,
    },
    {
      id: "mappings",
      title: "Question-Concept Links",
      value: mappings ? mappings.length : null,
      subtitle: mappings
        ? `${llmMappingsCount} LLM · ${mappings.length - llmMappingsCount} manual`
        : "Auditable question mappings",
      href: "/concepts/associations",
      cta: "Inspect mappings",
      icon: Link2,
      isLoading: mappingsQuery.isLoading,
      isError: mappingsQuery.isError,
    },
    {
      id: "rejected",
      title: "Rejected / Excluded Signals",
      value: rejected ? rejectedCount : null,
      subtitle: "Invalid or low-confidence observations",
      href: "/admin/learning/observation-monitoring",
      cta: "Monitor signals",
      icon: Activity,
      isLoading: rejectedQuery.isLoading,
      isError: rejectedQuery.isError,
      highlightTone: rejectedCount > 0 ? "danger" : "default",
      indicatorLabel: rejectedCount > 0 ? "Review" : undefined,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
      {/* 1. Executive Header */}
      <Enter>
        <AdminDashboardHeader
          lastUpdatedAt={lastUpdatedAt}
          isRefreshing={isRefreshing}
          onRefresh={handleRefreshAll}
        />
      </Enter>

      {/* 2. Key Performance Indicators */}
      <Enter delay={0.03}>
        <AdminKpiGrid items={kpiItems} />
      </Enter>

      {/* 3. Platform Analytics (Real Backend Data Only) */}
      <Enter delay={0.06}>
        <AdminAnalyticsSection
          users={users}
          usersLoading={usersQuery.isLoading}
          usersError={usersQuery.isError}
          onRetryUsers={() => void usersQuery.refetch()}
          concepts={conceptsQuery.data?.results}
          conceptsLoading={conceptsQuery.isLoading}
          conceptsError={conceptsQuery.isError}
          onRetryConcepts={() => void conceptsQuery.refetch()}
          proposals={proposals}
          proposalsLoading={proposalsQuery.isLoading}
          proposalsError={proposalsQuery.isError}
          onRetryProposals={() => void proposalsQuery.refetch()}
        />
      </Enter>

      {/* 4. Priority Pending Moderation Queue */}
      <Enter delay={0.09}>
        <AdminPendingModeration
          proposals={proposals}
          isLoading={proposalsQuery.isLoading}
          isError={proposalsQuery.isError}
          onRetry={() => void proposalsQuery.refetch()}
          onModerated={handleModerated}
        />
      </Enter>

      {/* 5. Data Quality & Learning Signals */}
      <Enter delay={0.12}>
        <AdminDataQualitySection
          mappings={mappings}
          mappingsLoading={mappingsQuery.isLoading}
          mappingsError={mappingsQuery.isError}
          onRetryMappings={() => void mappingsQuery.refetch()}
          rejected={rejected}
          rejectedLoading={rejectedQuery.isLoading}
          rejectedError={rejectedQuery.isError}
          onRetryRejected={() => void rejectedQuery.refetch()}
        />
      </Enter>

      {/* 6. Quick Admin Actions */}
      <Enter delay={0.15}>
        <AdminQuickActions />
      </Enter>

      {/* 7. Recent Admin Activity (Honest Backend Boundary) */}
      <Enter delay={0.18}>
        <AdminRecentActivity />
      </Enter>
    </div>
  );
}
