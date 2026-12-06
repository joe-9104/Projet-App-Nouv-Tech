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
import { LogoMark } from "@/components/brand";
import { DocumentStatusBadge } from "@/components/documents/document-status";
import { PreviewBadge } from "@/components/preview";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { MasteryState } from "@/types/learning";

type QuickActionKey = "explain" | "summarize" | "quiz";
type CitationTarget = "page12" | "page14";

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
    prompt: "Explain why early-layer gradients vanish in deep sigmoid networks.",
    lead: "In reverse-mode differentiation, the sensitivity at layer k multiplies every intermediate local Jacobian from layer L back to k + 1.",
    detail:
      "When layers use saturated sigmoid activations, the largest singular value satisfies σ_max(∂h_l / ∂h_{l-1}) ≤ 0.25·‖W_l‖₂. Multiplying factors below 1 across depth contracts ‖∂L / ∂h_k‖ exponentially — visible in the layer-norm spectrum.",
    takeaway: "Residual skip connections add +I to each block Jacobian, preserving gradient flow.",
  },
  summarize: {
    prompt: "Summarize §3.2 Jacobian Products & Numerical Stability.",
    lead: "• Backpropagation evaluates ∂L / ∂h_k via chained local Jacobians in reverse topological order.",
    detail:
      "• Product conditioning governs trainability: σ_max < 1 yields vanishing updates; σ_max > 1 risks explosion without normalization or clipping.",
    takeaway: "• Non-saturating activations (ReLU) and identity skip paths stabilize deep optimization.",
  },
  quiz: {
    prompt: "Generate a targeted check from the highlighted passage.",
    lead: "Q1 · Concept: Jacobian Chain Rule — If each of 10 sigmoid layers scales gradient norm by at most 0.25, by roughly what factor do early-layer updates shrink?",
    detail:
      "Answer: 0.25¹⁰ ≈ 9.5 × 10⁻⁷ (multiplicative decay across local Jacobians, not additive).",
    takeaway: "Grounded directly in Chapter 3 · Page 12 and empirically plotted in Fig 3.4.",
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
    name: "Jacobian Chain Rule",
    accuracy: 92,
    state: "high",
    stateLabel: "High",
    meta: "92%",
    barColor: "var(--color-mastery-high)",
  },
  {
    name: "Residual Connections",
    accuracy: 64,
    state: "developing",
    stateLabel: "Developing",
    meta: "64%",
    barColor: "var(--color-mastery-developing)",
  },
  {
    name: "Conjugate Priors",
    accuracy: 48,
    state: "low",
    stateLabel: "Low",
    meta: "48%",
    barColor: "var(--color-mastery-low)",
  },
  {
    name: "Expectation–Maximization",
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
                CS 229 / Lecture_08_Backpropagation.pdf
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
                    CS 229 · Lecture 08 — Backpropagation &amp; Gradient Flow
                  </h3>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-canvas px-2 py-1 font-mono text-[11px] font-medium tabular text-fg-2">
                  <BookOpen className="size-3 text-fg-3" aria-hidden />
                  Page 12 / 28
                </span>
              </div>

              {/* Academic Document Body */}
              <div className="mt-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-fg-2">
                    § 3.2 · Jacobian Products &amp; Numerical Stability
                  </span>
                  <span className="font-mono text-[10px] text-fg-3">Chapter 3</span>
                </div>

                <p className="text-[13px] leading-6 text-fg-2">
                  Consider an L-layer composition{" "}
                  <span className="font-mono text-[12px] text-fg">h_l = f_l(h_&#123;l-1&#125;, θ_l)</span>{" "}
                  terminating in scalar empirical risk{" "}
                  <span className="font-mono text-[12px] text-fg">L(h_L)</span>. Applying reverse-mode
                  differentiation yields the exact sensitivity at hidden representation{" "}
                  <span className="font-mono text-[12px] text-fg">h_k</span>:
                </p>

                {/* Mathematical Jacobian Chain Rule Block */}
                <div className="overflow-x-auto rounded-lg border border-line bg-canvas px-3.5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <code className=" whitespace-nowrap font-mono text-[12px] font-medium tracking-tight text-ink sm:text-[13px]">
                      ∂L / ∂h_k = (∂L / ∂h_L) · ∏ (∂h_l / ∂h_&#123;l-1&#125;)
                    </code>
                    <span className="shrink-0 font-mono text-[11px] text-fg-3">(Eq. 3.8)</span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-fg-3">
                    where product index l runs from k + 1 to L in reverse topological order
                  </p>
                </div>

                {/* Golden-Tinted Highlighted Passage */}
                <div
                  onClick={() => setFocusedCitation("page12")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setFocusedCitation("page12");
                    }
                  }}
                  className={cn(
                    "rounded-lg border border-gold-line bg-gold-tint p-3.5 text-left transition-shadow duration-200",
                    focusedCitation === "page12" && "ring-2 ring-gold/45",
                  )}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-gold-ink">
                      <span aria-hidden className="size-1.5 rounded-full bg-gold" />
                      Selected passage · Page 12
                    </span>
                    <span className="font-mono text-[10px] text-gold-ink">Cited</span>
                  </div>
                  <p className="text-[12.5px] leading-5 text-fg">
                    Whenever the spectral norm of intermediate Jacobians satisfies{" "}
                    <span className="font-mono text-[11.5px] font-medium">
                      σ_max(∂h_l / ∂h_&#123;l-1&#125;) &lt; 1
                    </span>
                    , repeated multiplication contracts{" "}
                    <span className="font-mono text-[11.5px] font-medium">‖∂L / ∂h_k‖</span>{" "}
                    exponentially with depth <span className="font-mono text-[11.5px]">L − k</span>,
                    starving early parameters of gradient signal.
                  </p>
                </div>

                {/* Linked Figure Callout (Page 14 · Fig 3.4) */}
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
                    "flex items-center justify-between gap-3 rounded-lg border bg-canvas/70 px-3 py-2 text-left transition-all duration-200",
                    focusedCitation === "page14"
                      ? "border-gold-line bg-gold-tint/70 ring-2 ring-gold/45"
                      : "border-line-subtle hover:border-line",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[11px] font-medium text-fg">
                      Cross-reference · Fig 3.4 (Page 14)
                    </p>
                    <p className="truncate text-xs text-fg-2">
                      Layer-wise singular value decay across a 12-layer sigmoid MLP vs. ResNet skip block
                    </p>
                  </div>
                  <div className="hidden shrink-0 items-end gap-1 sm:flex" aria-hidden>
                    {[18, 14, 10, 7, 4, 3].map((h, idx) => (
                      <span
                        key={idx}
                        className="w-1.5 rounded-xs bg-ink/75"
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
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => setActiveAction(chip.key)}
                        aria-pressed={active}
                        className={cn(
                          "inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-all",
                          active
                            ? "border-ink bg-ink text-white shadow-xs"
                            : "border-line bg-surface text-fg-2 hover:border-[#d2d2ce] hover:text-fg",
                        )}
                      >
                        {active && <span aria-hidden className="size-1.5 rounded-full bg-gold" />}
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Grounded Explanation Card */}
              <div className="mt-3.5 rounded-lg border border-line bg-surface p-3.5 shadow-xs">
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

                {/* Clickable Citation Pills */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line-subtle pt-2.5">
                  <button
                    type="button"
                    onClick={() => setFocusedCitation("page12")}
                    className={cn(
                      "inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium transition-colors",
                      focusedCitation === "page12"
                        ? "border-gold-line bg-gold-tint text-gold-ink"
                        : "border-line bg-canvas text-fg-2 hover:border-gold-line hover:text-fg",
                    )}
                  >
                    <span aria-hidden className="size-1.5 rounded-full bg-gold" />
                    Source: Chapter 3 · Page 12
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusedCitation("page14")}
                    className={cn(
                      "inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium transition-colors",
                      focusedCitation === "page14"
                        ? "border-gold-line bg-gold-tint text-gold-ink"
                        : "border-line bg-canvas text-fg-2 hover:border-gold-line hover:text-fg",
                    )}
                  >
                    <span aria-hidden className="size-1.5 rounded-full bg-gold" />
                    Source: Page 14 · Fig 3.4
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Layered Floating Intelligence Cards (c & d)
          Stacked cleanly below <lg to prevent mobile overflow; architecturally layered over bottom rail on lg+ */}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:relative lg:z-10 lg:-mt-16 lg:px-5">
        {/* (c) Floating Learning Progress Card — 4-state concept mastery */}
        <div className="rounded-xl border border-line bg-surface p-4 shadow-pop">
          <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-2.5">
            <div className="flex items-center gap-2">
              <TrendingUp className="size-3.5 text-gold-ink" aria-hidden />
              <span className="text-xs font-semibold text-fg">Concept Mastery Profile</span>
            </div>
            <span className="font-mono text-[10px] text-fg-3">4 epistemic states</span>
          </div>

          <ul className="mt-3 space-y-2.5">
            {HERO_CONCEPTS.map((item) => {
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
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${item.accuracy}%`, background: item.barColor }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {/* (d) Floating Personalized Recommendation Card */}
        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-4 shadow-pop">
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
                  CS 242
                </span>
                <h4 className="text-[13px] font-semibold text-fg">Synchronization</h4>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-5 text-fg-2">
                Synchronization — Recommended because your recent answers indicate difficulties with
                this concept.
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-between gap-2 rounded-lg border border-gold-line/80 bg-gold-tint/70 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-gold-ink">
              <CheckCircle2 className="size-3.5 shrink-0 text-gold-ink" aria-hidden />
              <span>Goal: Happens-before ordering &amp; mutual exclusion</span>
            </span>
            <span className="shrink-0 font-mono text-[10px] font-semibold text-gold-ink">
              52% · 5 obs
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
