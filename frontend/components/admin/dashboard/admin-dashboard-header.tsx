"use client";

import { Calendar, Clock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface AdminDashboardHeaderProps {
  lastUpdatedAt: Date | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function AdminDashboardHeader({
  lastUpdatedAt,
  isRefreshing,
  onRefresh,
}: AdminDashboardHeaderProps) {
  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  const updatedLabel = lastUpdatedAt
    ? new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(lastUpdatedAt)
    : "Syncing…";

  return (
    <div className="flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <p className="eyebrow text-gold-ink">Administration · Athenia</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg sm:text-[28px]">
          Admin Overview
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-fg-2">
          Monitor Athenia&apos;s learning ecosystem, manage platform users and maintain the quality of pedagogical intelligence.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-fg-2 shadow-xs">
          <Calendar className="size-3.5 text-fg-3" aria-hidden />
          {todayLabel}
        </span>
        <span
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 font-mono text-[11px] tabular text-fg-3"
          title="Last synchronized with backend"
        >
          <Clock className="size-3" aria-hidden />
          Updated {updatedLabel}
        </span>
        <Button
          variant="secondary"
          size="sm"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh admin dashboard"
        >
          <RefreshCw className={cn("size-3.5", isRefreshing && "animate-spin")} aria-hidden />
          Refresh
        </Button>
      </div>
    </div>
  );
}
