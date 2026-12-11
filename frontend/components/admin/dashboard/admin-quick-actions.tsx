"use client";

import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BookOpenText,
  ClipboardList,
  Link2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { SectionHeader, Surface } from "@/components/ui/surface";

const QUICK_ACTIONS = [
  {
    title: "Manage Users",
    description: "Create, edit, activate or manage administrator roles.",
    href: "/admin/users",
    icon: Users,
  },
  {
    title: "Open Concept Catalog",
    description: "Maintain canonical pedagogical concepts and aliases.",
    href: "/concepts",
    icon: BookOpenText,
  },
  {
    title: "Review Pending Proposals",
    description: "Approve, merge or reject AI-proposed concepts.",
    href: "/concepts/proposals",
    icon: ShieldCheck,
  },
  {
    title: "Inspect Question-Concept Links",
    description: "Audit LLM and manual question-to-concept mappings.",
    href: "/concepts/associations",
    icon: Link2,
  },
  {
    title: "Monitor Learning Signals",
    description: "Review rejected or low-confidence observations.",
    href: "/admin/learning/observation-monitoring",
    icon: Activity,
  },
  {
    title: "Quiz Monitoring",
    description: "Inspect generated quizzes, attempts and B↔C resolution.",
    href: "/admin/learning/quiz-monitoring",
    icon: ClipboardList,
  },
] as const;

export function AdminQuickActions() {
  return (
    <Surface className="p-5 sm:p-6">
      <SectionHeader
        eyebrow="Operations"
        title="Quick Actions"
        description="Jump directly to core administration and moderation workflows."
      />

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="group flex items-start gap-3 rounded-xl border border-line bg-canvas/45 p-3.5 transition-[border-color,background-color,box-shadow] duration-150 hover:border-gold-line hover:bg-gold-tint/25 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg-2 transition-colors group-hover:border-gold-line group-hover:bg-gold-tint group-hover:text-ink">
                <Icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <p className="truncate text-[13px] font-semibold text-fg">{action.title}</p>
                  <ArrowUpRight
                    className="size-3.5 shrink-0 text-fg-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg"
                    aria-hidden
                  />
                </div>
                <p className="mt-0.5 line-clamp-2 text-xs leading-4.5 text-fg-2">
                  {action.description}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </Surface>
  );
}
