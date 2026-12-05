"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CornerDownLeft,
  FileText,
  GraduationCap,
  ListChecks,
  Network,
  Search,
  Sparkles,
  Trophy,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/surface";
import { ALL_NAV } from "@/config/navigation";
import { useDocuments } from "@/features/documents/use-documents";
import { previewConcepts, previewCourses } from "@/mocks/learning";
import { masteryState } from "@/lib/mastery";
import { cn } from "@/lib/utils";

type GroupName = "Actions" | "Documents" | "Courses" | "Concepts" | "Pages";
type FilterTab = "all" | GroupName;

interface Entry {
  id: string;
  group: GroupName;
  label: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: "gold" | "success" | "neutral";
  icon: LucideIcon;
  href: string;
  keywords?: string;
}

const FILTER_TABS: { value: FilterTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "Actions", label: "Actions" },
  { value: "Documents", label: "PDFs" },
  { value: "Courses", label: "Courses" },
  { value: "Concepts", label: "Concepts" },
  { value: "Pages", label: "Pages" },
];

const PAGE_DESCRIPTIONS: Record<string, string> = {
  "/dashboard": "Overview, weekly progress & quick actions",
  "/courses": "Curriculum collections & concept breakdown",
  "/documents": "Upload, index & manage course PDFs",
  "/workspace": "Split-screen PDF reader & RAG AI tutor",
  "/quizzes": "Generate adaptive concept-grounded quizzes",
  "/quizzes/history": "Past attempts, scores & detailed corrections",
  "/study-plan": "Prioritized gap-to-improvement schedule",
  "/analytics": "Mastery vs. confidence & trajectory charts",
  "/knowledge-map": "Interactive SVG concept constellation atlas",
  "/gamification": "Minerva companion, XP, streaks & badges",
  "/notifications": "Study alerts, quiz updates & reward events",
  "/profile": "Account credentials & pedagogical summary",
  "/settings": "Citation preferences & backend API status",
};

function highlightMatch(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded-[3px] bg-gold/35 px-0.5 text-ink">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const docs = useDocuments();

  const allEntries = useMemo<Entry[]>(() => {
    const actions: Entry[] = [
      {
        id: "upload",
        group: "Actions",
        label: "Upload a course PDF",
        subtitle: "Import slides, chapters, or papers into your library",
        badge: "Quick action",
        badgeTone: "gold",
        icon: Upload,
        href: "/documents?upload=1",
        keywords: "import pdf file add",
      },
      {
        id: "demo-workspace",
        group: "Actions",
        label: "Open Interactive Study Workspace",
        subtitle: "CS 229 · Backpropagation & Gradient Flow (16-page demo)",
        badge: "Workspace",
        badgeTone: "neutral",
        icon: Sparkles,
        href: "/workspace/demo-cs229",
        keywords: "ai tutor rag chat pdf study",
      },
      {
        id: "new-quiz",
        group: "Actions",
        label: "Start a Practice Quiz",
        subtitle: "Configure course, concepts, and difficulty",
        badge: "QCM",
        badgeTone: "neutral",
        icon: ListChecks,
        href: "/quizzes",
        keywords: "test exam assessment qcm",
      },
      {
        id: "companion",
        group: "Actions",
        label: "Check Minerva & Study Streak",
        subtitle: "View XP progression, badges, and companion status",
        icon: Trophy,
        href: "/gamification",
        keywords: "pet owl xp rewards badges streak",
      },
    ];

    const documents: Entry[] = (docs.data?.results ?? []).map((d) => ({
      id: d.id,
      group: "Documents",
      label: d.original_filename,
      subtitle: d.status === "ready" ? "Ready for AI workspace & RAG search" : `Status: ${d.status}`,
      badge: d.status === "ready" ? "Ready" : d.status,
      badgeTone: d.status === "ready" ? "success" : "neutral",
      icon: FileText,
      href: `/workspace/${d.id}`,
      keywords: "pdf file document",
    }));

    const courses: Entry[] = previewCourses.map((c) => ({
      id: c.id,
      group: "Courses",
      label: `${c.code} — ${c.title}`,
      subtitle: `${c.masteredConcepts}/${c.conceptCount} concepts mastered · ${c.semester}`,
      badge: c.mastery !== null ? `${c.mastery}%` : "—",
      badgeTone: "neutral",
      icon: GraduationCap,
      href: `/courses?course=${c.id}`,
      keywords: `${c.code} ${c.title}`,
    }));

    const concepts: Entry[] = previewConcepts.map((c) => {
      const course = previewCourses.find((cr) => cr.id === c.courseId);
      const state = masteryState(c.accuracy, c.observations);
      return {
        id: c.id,
        group: "Concepts",
        label: c.name,
        subtitle: `${course?.code ?? ""} · ${c.observations} observations`,
        badge: state === "unknown" ? "Unknown" : `${c.accuracy}%`,
        badgeTone: state === "high" ? "success" : "neutral",
        icon: Network,
        href: `/knowledge-map?concept=${c.id}`,
        keywords: `${c.name} ${course?.code ?? ""} ${state}`,
      };
    });

    const pages: Entry[] = ALL_NAV.map((n) => ({
      id: n.href,
      group: "Pages",
      label: n.label,
      subtitle: PAGE_DESCRIPTIONS[n.href],
      icon: n.icon,
      href: n.href,
      keywords: n.href,
    }));

    return [...actions, ...documents, ...courses, ...concepts, ...pages];
  }, [docs.data]);

  const entries = useMemo<Entry[]>(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter((e) => {
      if (activeTab !== "all" && e.group !== activeTab) return false;
      // Keep the default empty-query view focused: show Actions, Documents, and Pages unless user searches or selects Courses/Concepts
      if (!q && activeTab === "all" && (e.group === "Concepts" || e.group === "Courses")) {
        return false;
      }
      if (!q) return true;
      return (
        e.label.toLowerCase().includes(q) ||
        (e.subtitle?.toLowerCase().includes(q) ?? false) ||
        (e.keywords?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allEntries, activeTab, query]);

  const safeCursor = Math.min(cursor, Math.max(0, entries.length - 1));

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${safeCursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [safeCursor]);

  function handleOpenChange(next: boolean) {
    if (!next) {
      setQuery("");
      setActiveTab("all");
      setCursor(0);
    }
    onOpenChange(next);
  }

  function go(entry: Entry) {
    handleOpenChange(false);
    router.push(entry.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => (entries.length ? (c + 1) % entries.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => (entries.length ? (c - 1 + entries.length) % entries.length : 0));
    } else if (e.key === "Enter" && entries[safeCursor]) {
      e.preventDefault();
      go(entries[safeCursor]);
    } else if (e.key === "Tab") {
      e.preventDefault();
      const idx = FILTER_TABS.findIndex((t) => t.value === activeTab);
      const next = FILTER_TABS[(idx + (e.shiftKey ? -1 : 1) + FILTER_TABS.length) % FILTER_TABS.length];
      setActiveTab(next.value);
      setCursor(0);
    }
  }

  let lastGroup = "";
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        title="Search Athenia"
        description="Jump to a page, action, course, concept, or uploaded document"
        hideClose
        hideHeader
        className="top-[14%] max-w-2xl overflow-hidden rounded-xl border border-line bg-surface p-0 shadow-lg [--ty:0px]"
        onKeyDown={onKeyDown}
      >
        {/* Top Search Bar */}
        <div className="flex items-center gap-3 border-b border-line bg-surface px-4">
          <Search className={cn("size-4 shrink-0 transition-colors", query ? "text-champagne" : "text-fg-3")} aria-hidden />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            placeholder="Search pages, PDFs, courses, or concepts…"
            aria-label="Search Athenia"
            className="h-13 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-3"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCursor(0);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="flex size-6 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          )}
          <Kbd>esc</Kbd>
        </div>

        {/* Scope Filter Pills */}
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-line-subtle bg-canvas/70 px-3 py-2">
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setActiveTab(tab.value);
                  setCursor(0);
                  inputRef.current?.focus();
                }}
                className={cn(
                  "shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "bg-ink text-white shadow-xs"
                    : "text-fg-2 hover:bg-surface hover:text-fg",
                )}
              >
                {tab.label}
              </button>
            );
          })}
          <span className="ml-auto hidden shrink-0 font-mono text-[11px] text-fg-3 sm:inline">
            {entries.length} {entries.length === 1 ? "result" : "results"}
          </span>
        </div>

        {/* Results Stream */}
        <div ref={listRef} role="listbox" aria-label="Search results" className="max-h-[360px] overflow-y-auto p-2">
          {entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
              <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-line bg-canvas text-fg-3">
                <BookOpen className="size-4" />
              </div>
              <p className="text-sm font-medium text-fg">No matches for “{query}”</p>
              <p className="mt-1 text-xs text-fg-2">
                Try searching a course code like <span className="font-mono text-fg">CS 229</span>, a concept, or a page name.
              </p>
            </div>
          ) : (
            entries.map((e, i) => {
              const header = e.group !== lastGroup ? e.group : null;
              lastGroup = e.group;
              const selected = i === safeCursor;
              return (
                <div key={`${e.group}-${e.id}`}>
                  {header && (
                    <div className={cn("flex items-center justify-between px-3 pb-1.5 pt-2.5", i === 0 && "pt-1")}>
                      <p className="eyebrow">{header}</p>
                    </div>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-index={i}
                    onMouseMove={() => setCursor(i)}
                    onClick={() => go(e)}
                    className={cn(
                      "group flex w-full items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition-colors",
                      selected
                        ? "border-gold-line/80 bg-gold-tint/85 text-fg"
                        : "border-transparent text-fg hover:bg-canvas",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-md border transition-colors",
                        selected
                          ? "border-gold-line bg-surface text-gold-ink shadow-xs"
                          : "border-line-subtle bg-canvas text-fg-2",
                      )}
                    >
                      <e.icon className="size-4" strokeWidth={1.8} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium leading-5 text-fg">
                        {highlightMatch(e.label, query)}
                      </span>
                      {e.subtitle && (
                        <span className="block truncate text-[12px] leading-4 text-fg-2">
                          {highlightMatch(e.subtitle, query)}
                        </span>
                      )}
                    </span>

                    {e.badge && (
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-medium",
                          e.badgeTone === "gold"
                            ? "border-gold-line bg-gold-tint text-gold-ink"
                            : e.badgeTone === "success"
                              ? "border-[#cfe6de] bg-success-bg text-success"
                              : "border-line bg-surface text-fg-2",
                        )}
                      >
                        {e.badge}
                      </span>
                    )}

                    {selected && (
                      <span className="hidden shrink-0 items-center gap-1 rounded border border-gold-line/70 bg-surface px-1.5 py-0.5 font-mono text-[10px] text-gold-ink sm:inline-flex">
                        <CornerDownLeft className="size-3" />
                      </span>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Keyboard Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-canvas px-4 py-2 text-[11px] text-fg-2">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Kbd>
                <ArrowUp className="size-2.5" />
              </Kbd>
              <Kbd>
                <ArrowDown className="size-2.5" />
              </Kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <Kbd>↵</Kbd>
              Open
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Kbd>Tab</Kbd>
              Filter
            </span>
          </div>
          <span className="font-mono text-[10.5px] text-fg-3">Athenia Command Palette</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
