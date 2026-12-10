"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  BookOpenText,
  Link2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { adminUsersApi } from "@/features/admin/admin-users.api";
import { conceptsApi } from "@/features/concepts/concepts.api";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { PageHeader, Surface } from "@/components/ui/surface";

export function AdminDashboardView() {
  const usersQuery = useQuery({
    queryKey: ["admin", "users", "summary"],
    queryFn: () => adminUsersApi.list(),
    staleTime: 20_000,
    retry: false,
  });

  const conceptsQuery = useQuery({
    queryKey: ["learning", "concepts", "summary"],
    queryFn: () => conceptsApi.listConcepts(),
    staleTime: 20_000,
    retry: false,
  });

  const proposalsQuery = useQuery({
    queryKey: ["learning", "proposals", "pending", "summary"],
    queryFn: () => conceptsApi.listProposals("pending"),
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

  const isLoading =
    usersQuery.isLoading ||
    conceptsQuery.isLoading ||
    proposalsQuery.isLoading ||
    mappingsQuery.isLoading ||
    rejectedQuery.isLoading;

  const isError =
    usersQuery.isError ||
    conceptsQuery.isError ||
    proposalsQuery.isError ||
    mappingsQuery.isError ||
    rejectedQuery.isError;

  const cards = [
    {
      title: "Users",
      value: usersQuery.data?.users.length ?? 0,
      subtitle: `${(usersQuery.data?.users ?? []).filter((u) => u.is_active).length} active accounts`,
      href: "/admin/users",
      icon: Users,
      cta: "Manage users",
    },
    {
      title: "Concept Catalog",
      value: conceptsQuery.data?.count ?? 0,
      subtitle: "Registered pedagogical concepts",
      href: "/concepts",
      icon: BookOpenText,
      cta: "Open catalog",
    },
    {
      title: "Pending Proposals",
      value: proposalsQuery.data?.proposals.length ?? 0,
      subtitle: "LLM concepts awaiting moderation",
      href: "/concepts/proposals",
      icon: ShieldCheck,
      cta: "Moderate proposals",
    },
    {
      title: "Question-Concept Links",
      value: mappingsQuery.data?.question_concepts.length ?? 0,
      subtitle: "Auditable mappings (LLM & manual)",
      href: "/concepts/associations",
      icon: Link2,
      cta: "Inspect mappings",
    },
    {
      title: "Rejected / Excluded Signals",
      value: rejectedQuery.data?.rejected_observations.length ?? 0,
      subtitle: "Invalid or low-confidence observations",
      href: "/admin/learning/observation-monitoring",
      icon: Activity,
      cta: "Monitor signals",
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        eyebrow="Administration · Athenia"
        title="Admin Dashboard"
        description="Manage platform users, moderate the pedagogical concept catalog, and monitor System C learning signals."
      />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="Could not load admin metrics"
          description="Verify your administrator session and retry."
          onRetry={() => {
            void usersQuery.refetch();
            void conceptsQuery.refetch();
            void proposalsQuery.refetch();
            void mappingsQuery.refetch();
            void rejectedQuery.refetch();
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Surface key={card.href} className="flex flex-col justify-between p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-fg-2">{card.title}</p>
                    <p className="mt-1.5 font-mono text-3xl font-semibold tabular text-fg">
                      {card.value}
                    </p>
                    <p className="mt-1 text-xs text-fg-3">{card.subtitle}</p>
                  </div>
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-gold-line bg-gold-tint text-ink">
                    <Icon className="size-5" aria-hidden />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-line-subtle">
                  <Button asChild variant="ghost" size="xs" className="px-0">
                    <Link href={card.href}>
                      {card.cta}
                      <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </Button>
                </div>
              </Surface>
            );
          })}
        </div>
      )}
    </div>
  );
}
