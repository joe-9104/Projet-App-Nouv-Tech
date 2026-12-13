"use client";

import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { LogoMark } from "@/components/brand";
import { DocumentStatusBadge } from "@/components/documents/document-status";
import { PreviewBadge } from "@/components/preview";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { MasteryState } from "@/types/learning";

type QuickActionKey = "explain" | "summarize" | "quiz";
type CitationTarget = "page12" | "page14";

const EASE = [0.22, 1, 0.36, 1] as const;

const QUICK_ACTIONS: { key: QuickActionKey; label: string }[] = [
  { key: "explain", label: "Explain" },
  { key: "summarize", label: "Summarize" },
  { key: "quiz", label: "Generate Quiz" },
];

const AI_RESPONSES: Record<
  QuickActionKey,
  {
    prompt: string;
    lead: string;
    detail: string;
    takeaway: string;
  }
> = {
  explain: {
    prompt: "Explain how the discriminant Δ tells us the number of solutions.",
    lead: "In a quadratic equation ax² + bx + c = 0, the discriminant Δ = b² − 4ac sits inside the square root.",
    detail:
      "Because √Δ is only real when Δ ≥ 0: if Δ > 0 you get two distinct solutions; if Δ = 0 the ±√0 vanishes leaving one repeated solution (−b / 2a); if Δ < 0 there are no real roots.",
    takeaway: "Example: for x² − 5x + 6 = 0, Δ = 25 − 24 = 1 > 0, giving x = 2 and x = 3.",
  },
  summarize: {
    prompt: "Summarize §2.2 Quadratic Equations & the Discriminant.",
    lead: "• Standard form: ax² + bx + c = 0 with a ≠ 0.",
    detail:
      "• Compute Δ = b² − 4ac first to see whether the parabola crosses the x-axis twice (Δ > 0), touches it once (Δ = 0), or never crosses it (Δ < 0).",
    takeaway: "• Roots are found with x = (−b ± √Δ) / 2a.",
  },
  quiz: {
    prompt: "Generate a quick check from the highlighted passage.",
    lead: "Q1 · Concept: Quadratic Formula — What are the solutions of x² − 5x + 6 = 0?",
    detail:
      "Answer: x = 2 and x = 3, because Δ = (−5)² − 4(1)(6) = 1, so x = (5 ± 1) / 2.",
    takeaway: "Grounded directly in Chapter 2 · Page 8 and plotted in Fig 2.2 (Page 10).",
  },
};

const HERO_CONCEPTS: {
  name: string;
  accuracy: number | null;
  state: MasteryState;
  stateLabel: string;
  meta: string;
  barColor?: string;
}[] = [
  {
    name: "Linear Equations",
    accuracy: 92,
    state: "high",
    stateLabel: "High",
    meta: "92%",
    barColor: "var(--color-mastery-high)",
  },
  {
    name: "Quadratic Formula",
    accuracy: 68,
    state: "developing",
    stateLabel: "Developing",
    meta: "68%",
    barColor: "var(--color-mastery-developing)",
  },
  {
    name: "Derivatives & Slopes",
    accuracy: 46,
    state: "low",
    stateLabel: "Low",
    meta: "46%",
    barColor: "var(--color-mastery-low)",
  },
  {
    name: "Integrals",
    accuracy: null,
    state: "unknown",
    stateLabel: "Unknown · 1 obs",
    meta: "—",
  },
];

export function HeroWorkspace() {
  const [activeAction, setActiveAction] = useState<QuickActionKey>("explain");
  const [focusedCitation, setFocusedCitation] = useState<CitationTarget>("page12");

  const response = AI_RESPONSES[activeAction];

  return (
    <div className="relative mx-auto w-full max-w-[1180px]">
      {/* Subtle architectural backdrop frame */}
      <div
        aria-hidden
        className="hairline-grid pointer-events-none absolute -inset-x-3 -inset-y-3 hidden rounded-2xl border border-line/70 opacity-75 sm:block"
      />

      {/* Primary Multi-Pane Athenia Workspace Window */}
      <div className="relative overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
        {/* Window Top Chrome */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/90 px-3.5 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex items-center gap-1.5" aria-hidden>
              <span className="size-2.5 rounded-full border border-line bg-surface-2" />
              <span className="size-2.5 rounded-full border border-line bg-surface-2" />
              <span className="size-2.5 rounded-full border border-gold-line bg-gold" />
            </div>
            <span aria-hidden className="h-3.5 w-px bg-line" />
            <div className="flex min-w-0 items-center gap-2">
              <FileText className="size-3.5 shrink-0 text-fg-2" aria-hidden />
              <span className="truncate font-mono text-[11px] font-medium text-fg">
                MATH 101 / Chapter_02_Quadratic_Equations.pdf
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <DocumentStatusBadge status="ready" />
            <PreviewBadge feature="aiChat" />
          </div>
        </div>

        {/* Split Study Panes: Course Document (Left) + Athenia AI Assistant (Right) */}
        <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* (a) Course Document Pane */}
          <div className="flex min-w-0 flex-col justify-between bg-surface p-4 sm:p-6 lg:col-span-7 lg:pb-24">
            <div>
              {/* Document Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
                <div className="min-w-0">
                  <p className="eyebrow text-[10px] text-fg-3">Course Document</p>
                  <h3 className="mt-0.5 truncate text-[13px] font-semibold text-fg sm:text-sm">
                    MATH 101 · Chapter 2 — Quadratic Equations &amp; Roots
                  </h3>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-canvas px-2 py-1 font-mono text-[11px] font-medium tabular text-fg-2">
                  <BookOpen className="size-3 text-fg-3" aria-hidden />
                  Page 8 / 20
                </span>
              </div>

              {/* Academic Document Body */}
              <div className="mt-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-fg-2">
                    § 2.2 · The Quadratic Formula &amp; Discriminant
                  </span>
                  <span className="font-mono text-[10px] text-fg-3">Chapter 2</span>
                </div>

                <p className="text-[13px] leading-6 text-fg-2">
                  For any quadratic equation{" "}
                  <span className="font-mono text-[12px] text-fg">ax² + bx + c = 0</span> with{" "}
                  <span className="font-mono text-[12px] text-fg">a ≠ 0</span>, the real roots
                  are determined by the discriminant{" "}
                  <span className="font-mono text-[12px] text-fg">Δ = b² − 4ac</span>:
                </p>

                {/* Mathematical Formula Block */}
                <div className="overflow-x-auto rounded-lg border border-line bg-canvas px-3.5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <code className="whitespace-nowrap font-mono text-[12px] font-medium tracking-tight text-ink sm:text-[13px]">
                      x = (−b ± √(b² − 4ac)) / 2a
                    </code>
                    <span className="shrink-0 font-mono text-[11px] text-fg-3">(Eq. 2.4)</span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-fg-3">
                    Example: x² − 5x + 6 = 0 → Δ = 1 → x₁ = 2, x₂ = 3
                  </p>
                </div>

                {/* Golden-Tinted Highlighted Passage with subtle living pulse */}
                <motion.div
                  onClick={() => setFocusedCitation("page12")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setFocusedCitation("page12");
                    }
                  }}
                  animate={
                    focusedCitation === "page12"
                      ? {
                          boxShadow: [
                            "0 0 0 2px rgb(245 185 27 / 0.35)",
                            "0 0 0 4px rgb(245 185 27 / 0.14)",
                            "0 0 0 2px rgb(245 185 27 / 0.35)",
                          ],
                        }
                      : { boxShadow: "0 0 0 0px rgb(245 185 27 / 0)" }
                  }
                  transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
                  className={cn(
                    "cursor-pointer rounded-lg border border-gold-line bg-gold-tint p-3.5 text-left transition-colors duration-200",
                    focusedCitation === "page12" && "ring-2 ring-gold/45",
                  )}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-gold-ink">
                      <span
                        aria-hidden
                        className={cn(
                          "size-1.5 rounded-full bg-gold",
                          focusedCitation === "page12" && "animate-pulse motion-reduce:animate-none",
                        )}
                      />
                      Selected passage · Page 8
                    </span>
                    <span className="rounded bg-gold/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-gold-ink">
                      Cited
                    </span>
                  </div>
                  <p className="text-[12.5px] leading-5 text-fg">
                    When <span className="font-mono text-[11.5px] font-medium">Δ &gt; 0</span>, the
                    equation has two distinct real solutions. When{" "}
                    <span className="font-mono text-[11.5px] font-medium">Δ = 0</span>, it has one
                    repeated root{" "}
                    <span className="font-mono text-[11.5px]">x = −b / 2a</span>. When{" "}
                    <span className="font-mono text-[11.5px] font-medium">Δ &lt; 0</span>, there are
                    no real roots.
                  </p>
                </motion.div>

                {/* Linked Figure Callout (Page 10 · Fig 2.2) */}
                <div
                  onClick={() => setFocusedCitation("page14")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setFocusedCitation("page14");
                    }
                  }}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-lg border bg-canvas/70 px-3 py-2 text-left transition-all duration-200",
                    focusedCitation === "page14"
                      ? "border-gold-line bg-gold-tint/70 ring-2 ring-gold/45"
                      : "border-line-subtle hover:border-line",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[11px] font-medium text-fg">
                      Cross-reference · Fig 2.2 (Page 10)
                    </p>
                    <p className="truncate text-xs text-fg-2">
                      Graph of y = x² − 5x + 6 crossing the x-axis at x = 2 and x = 3
                    </p>
                  </div>
                  <div className="hidden shrink-0 items-end gap-1 sm:flex" aria-hidden>
                    {[18, 14, 10, 7, 4, 3].map((h, idx) => (
                      <motion.span
                        key={idx}
                        initial={{ scaleY: 0.2 }}
                        whileInView={{ scaleY: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: 0.08 * idx, ease: EASE }}
                        className="w-1.5 origin-bottom rounded-xs bg-ink/75"
                        style={{ height: `${h}px` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* (b) Athenia AI Assistant Pane */}
          <div className="flex min-w-0 flex-col justify-between bg-canvas/45 p-4 sm:p-6 lg:col-span-5 lg:pb-24">
            <div>
              {/* Assistant Header */}
              <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-3">
                <div className="flex items-center gap-2">
                  <LogoMark className="size-6" tone="dark" />
                  <div>
                    <p className="text-[13px] font-semibold leading-4 text-fg">Athenia AI Tutor</p>
                    <p className="text-[11px] text-fg-3">Grounded in active course PDF</p>
                  </div>
                </div>
                <Badge tone="gold">
                  <Sparkles className="size-3" aria-hidden />
                  Verified RAG
                </Badge>
              </div>

              {/* Quick Action Chips */}
              <div className="mt-3.5">
                <p className="eyebrow mb-2 text-[10px]">Quick actions on selection</p>
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="AI quick actions">
                  {QUICK_ACTIONS.map((chip) => {
                    const active = activeAction === chip.key;
                    return (
                      <motion.button
                        key={chip.key}
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setActiveAction(chip.key)}
                        aria-pressed={active}
                        className={cn(
                          "inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-ink bg-ink text-white shadow-xs"
                            : "border-line bg-surface text-fg-2 hover:border-[#d2d2ce] hover:text-fg",
                        )}
                      >
                        {active && <span aria-hidden className="size-1.5 rounded-full bg-gold" />}
                        {chip.label}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Grounded Explanation Card with smooth controlled demo transition */}
              <div className="mt-3.5 rounded-lg border border-line bg-surface p-3.5 shadow-xs">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeAction}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: EASE }}
                  >
                    <p className="border-b border-line-subtle pb-2 text-xs font-medium text-fg-2">
                      “{response.prompt}”
                    </p>
                    <div className="mt-2.5 space-y-2 text-[12.5px] leading-5 text-fg">
                      <p>{response.lead}</p>
                      <p className="text-fg-2">{response.detail}</p>
                      <p className="rounded-md bg-canvas px-2.5 py-1.5 text-xs font-medium text-fg">
                        {response.takeaway}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Clickable Citation Pills */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line-subtle pt-2.5">
                  <button
                    type="button"
                    onClick={() => setFocusedCitation("page12")}
                    className={cn(
                      "inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium transition-all duration-150 hover:-translate-y-[0.5px]",
                      focusedCitation === "page12"
                        ? "border-gold-line bg-gold-tint text-gold-ink shadow-xs"
                        : "border-line bg-canvas text-fg-2 hover:border-gold-line hover:text-fg",
                    )}
                  >
                    <span aria-hidden className="size-1.5 rounded-full bg-gold" />
                    Source: Chapter 2 · Page 8
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusedCitation("page14")}
                    className={cn(
                      "inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium transition-all duration-150 hover:-translate-y-[0.5px]",
                      focusedCitation === "page14"
                        ? "border-gold-line bg-gold-tint text-gold-ink shadow-xs"
                        : "border-line bg-canvas text-fg-2 hover:border-gold-line hover:text-fg",
                    )}
                  >
                    <span aria-hidden className="size-1.5 rounded-full bg-gold" />
                    Source: Page 10 · Fig 2.2
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Layered Floating Intelligence Cards (c & d) */}
      <div
        data-hero-float-cards
        className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:relative lg:z-10 lg:-mt-16 lg:px-5"
      >
        {/* (c) Floating Learning Progress Card — 4-state concept mastery */}
        <div className="rounded-xl border border-line bg-surface p-4 shadow-pop transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg">
          <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-2.5">
            <div className="flex items-center gap-2">
              <TrendingUp className="size-3.5 text-gold-ink" aria-hidden />
              <span className="text-xs font-semibold text-fg">Concept Mastery Profile</span>
            </div>
            <span className="font-mono text-[10px] text-fg-3">4 epistemic states</span>
          </div>

          <ul className="mt-3 space-y-2.5">
            {HERO_CONCEPTS.map((item, idx) => {
              const isUnknown = item.state === "unknown";
              return (
                <li key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2 font-medium text-fg">
                      <span
                        aria-hidden
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          isUnknown && "border border-dashed border-fg-3 bg-transparent",
                        )}
                        style={isUnknown ? undefined : { background: item.barColor }}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>

                    <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] tabular">
                      {item.accuracy !== null && (
                        <span className="font-semibold text-fg">{item.accuracy}%</span>
                      )}
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 font-sans text-[10px] font-medium",
                          item.state === "high" && "bg-success-bg text-success",
                          item.state === "developing" && "bg-warning-bg text-warning-ink",
                          item.state === "low" && "bg-danger-bg text-danger-ink",
                          isUnknown && "border border-dashed border-line bg-surface-2 text-fg-2",
                        )}
                      >
                        {item.stateLabel}
                      </span>
                    </span>
                  </div>

                  {/* Progress representation: NEVER render Unknown as a 0% bar */}
                  {isUnknown ? (
                    <div
                      aria-label="Insufficient observations — uncalibrated"
                      className="h-1.5 w-full rounded-full border border-dashed border-mastery-unknown bg-transparent"
                    />
                  ) : (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${item.accuracy}%` }}
                        viewport={{ once: true, margin: "-40px" }}
                        transition={{ duration: 0.72, delay: 0.1 + idx * 0.08, ease: EASE }}
                        className="h-full rounded-full"
                        style={{ background: item.barColor }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {/* (d) Floating Personalized Recommendation Card */}
        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-4 shadow-pop transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg">
                <span aria-hidden className="size-2 rounded-full bg-gold" />
                Recommended Next Step
              </span>
              <div className="flex items-center gap-1.5">
                <Badge tone="danger">High Priority</Badge>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular text-fg-2">
                  <Clock className="size-3 text-fg-3" aria-hidden />
                  15 min
                </span>
              </div>
            </div>

            <div className="mt-3">
              <div className="flex items-center gap-2">
                <span className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-medium text-fg-2">
                  MATH 101
                </span>
                <h4 className="text-[13px] font-semibold text-fg">Derivatives &amp; Slopes</h4>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-5 text-fg-2">
                Derivatives &amp; Slopes — Recommended because your recent quiz answers show a few
                mistakes with the power rule.
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-between gap-2 rounded-lg border border-gold-line/80 bg-gold-tint/70 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-gold-ink">
              <CheckCircle2 className="size-3.5 shrink-0 text-gold-ink" aria-hidden />
              <span>Goal: Power rule d/dx(xⁿ) = n·xⁿ⁻¹ &amp; tangent slope</span>
            </span>
            <span className="shrink-0 font-mono text-[10px] font-semibold text-gold-ink">
              46% · 5 obs
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
