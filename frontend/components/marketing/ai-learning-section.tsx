"use client";

import { useState } from "react";
import {
  BookOpenCheck,
  Feather,
  FileText,
  ListChecks,
  NotebookPen,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/motion";
import { PreviewBadge } from "@/components/preview";
import { cn } from "@/lib/utils";

type ActionId = "explain" | "summarize" | "simplify" | "quiz" | "notes";

interface QuickActionSpec {
  id: ActionId;
  label: string;
  icon: LucideIcon;
  modeTag: string;
  heading: string;
  blocks: { label?: string; text: string; mono?: boolean }[];
  citations: string[];
}

const ACTIONS: QuickActionSpec[] = [
  {
    id: "explain",
    label: "Explain",
    icon: Sparkles,
    modeTag: "Step-by-step derivation",
    heading: "Why Beta(α, β) is conjugate to the Binomial likelihood",
    blocks: [
      {
        label: "1 · Prior × Likelihood",
        text: "Multiplying the Beta prior θ^(α−1)(1−θ)^(β−1) by the Binomial likelihood θ^k(1−θ)^(n−k) combines exponents of identical algebraic form.",
      },
      {
        label: "2 · Posterior kernel",
        text: "p(θ | k, n) ∝ θ^(α + k − 1) · (1 − θ)^(β + n − k − 1) ⇒ Beta(α + k, β + n − k)",
        mono: true,
      },
      {
        label: "3 · Implication",
        text: "Sequential evidence updates reduce to closed-form hyperparameter addition without numerical integration.",
      },
    ],
    citations: ["STAT 310 · Ch. 4 · Page 42", "§4.2 Theorem 4.1 (Eq. 4.6)"],
  },
  {
    id: "summarize",
    label: "Summarize",
    icon: FileText,
    modeTag: "3-point synthesis",
    heading: "Executive summary · §4.2 Beta–Binomial Conjugacy",
    blocks: [
      {
        text: "• A prior family is conjugate if the posterior remains in the same parametric distribution family after observing data.",
      },
      {
        text: "• Hyperparameters α and β act as pseudo-counts of prior successes and failures added directly to observed k and n − k.",
      },
      {
        text: "• Posterior mean E[θ | data] = (α + k) / (α + β + n) forms a convex combination of prior mean and empirical frequency k/n.",
      },
    ],
    citations: ["STAT 310 · Ch. 4 · Page 42", "§4.2.1 Pseudo-count Interpretation"],
  },
  {
    id: "simplify",
    label: "Simplify",
    icon: Feather,
    modeTag: "Intuition first",
    heading: "Plain-language mental model",
    blocks: [
      {
        label: "Think of α and β as imaginary head-start flips",
        text: "Before flipping a coin n times, Beta(α, β) behaves as if you already observed α − 1 heads and β − 1 tails.",
      },
      {
        label: "Updating is just keeping score",
        text: "Observe k new heads and (n − k) new tails? Add them straight to your running tally: α_new = α + k, β_new = β + (n − k). As real data n grows large, the head-start fades out.",
      },
    ],
    citations: ["STAT 310 · Ch. 4 · Page 42"],
  },
  {
    id: "quiz",
    label: "Generate Quiz",
    icon: ListChecks,
    modeTag: "Concept check · 1 item",
    heading: "Generated from your highlighted passage",
    blocks: [
      {
        label: "Question · Conjugate Priors",
        text: "Starting from a Beta(2, 2) prior, you observe k = 7 successes in n = 10 Bernoulli trials. What is the exact posterior distribution?",
      },
      {
        label: "Verified answer",
        text: "Beta(2 + 7, 2 + 3) = Beta(9, 5), with posterior mean 9 / 14 ≈ 0.643.",
        mono: true,
      },
    ],
    citations: ["STAT 310 · Ch. 4 · Page 42", "Example 4.3 · Page 43"],
  },
  {
    id: "notes",
    label: "Create Study Notes",
    icon: NotebookPen,
    modeTag: "Structured revision card",
    heading: "Study Note · Beta–Binomial Update Rule",
    blocks: [
      {
        label: "Update identity",
        text: "Prior Beta(α, β) + Data k ~ Bin(n, θ)  →  Posterior Beta(α + k, β + n − k)",
        mono: true,
      },
      {
        label: "Common exam pitfall",
        text: "Do not add total trials n to β! Add failures (n − k) to β and successes k to α.",
      },
    ],
    citations: ["STAT 310 · Ch. 4 · Page 42", "§4.2 Exam Caution Box"],
  },
];

export function AiLearningSection() {
  const [selectedId, setSelectedId] = useState<ActionId>("explain");
  const active = ACTIONS.find((a) => a.id === selectedId) ?? ACTIONS[0];

  return (
    <section className="border-b border-line bg-canvas py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8">
        <Reveal>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow mb-2 text-gold-ink">03 · AI-Powered Learning</p>
              <h2 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.028em] text-fg sm:text-[36px]">
                Five precision study actions, anchored to the passage in front of you.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-fg-2">
              Instead of open-ended chat detached from your syllabus, Athenia acts directly on
              selected paragraphs and equations — citing every step.
            </p>
          </div>
        </Reveal>

        {/* Interactive Quick Action Toolbar */}
        <Reveal delay={0.06} className="mt-10">
          <div
            role="tablist"
            aria-label="Contextual AI study actions"
            className="flex flex-wrap items-center gap-2"
          >
            {ACTIONS.map((action) => {
              const Icon = action.icon;
              const isSelected = action.id === selectedId;
              return (
                <button
                  key={action.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedId(action.id)}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 py-2 text-[13px] font-medium transition-all",
                    isSelected
                      ? "border-ink bg-ink text-white shadow-sm"
                      : "border-line bg-surface text-fg-2 hover:border-[#d2d2ce] hover:text-fg",
                  )}
                >
                  <Icon
                    className={cn("size-3.5", isSelected ? "text-gold" : "text-fg-3")}
                    aria-hidden
                  />
                  <span>{action.label}</span>
                </button>
              );
            })}
          </div>
        </Reveal>

        {/* Split Demonstration: Selected Source Passage → Grounded Action Output */}
        <Reveal delay={0.1} className="mt-6">
          <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-line bg-surface shadow-md lg:grid-cols-12">
            {/* Left: Highlighted Course Passage */}
            <div className="flex flex-col justify-between border-b border-line bg-surface p-5 sm:p-7 lg:col-span-5 lg:border-b-0 lg:border-r">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
                  <span className="font-mono text-xs font-semibold text-fg">
                    STAT 310 · Chapter 4
                  </span>
                  <span className="font-mono text-[11px] text-fg-3">Page 42 / 64</span>
                </div>

                <p className="mt-4 font-mono text-[11px] font-semibold text-fg-2">
                  Theorem 4.1 · Beta–Binomial Conjugacy
                </p>

                <div className="mt-3 rounded-lg border border-gold-line bg-gold-tint p-4">
                  <p className="text-[13px] leading-6 text-fg">
                    Let <span className="font-mono text-xs">θ ~ Beta(α, β)</span> with{" "}
                    <span className="font-mono text-xs">α, β &gt; 0</span>, and suppose{" "}
                    <span className="font-mono text-xs">X | θ ~ Binomial(n, θ)</span>. Upon
                    observing <span className="font-mono text-xs">X = k</span> successes, the
                    posterior distribution of <span className="font-mono text-xs">θ</span> is closed
                    under sampling:
                  </p>
                  <div className="mt-2.5 overflow-x-auto rounded border border-gold-line/80 bg-surface px-3 py-2 font-mono text-xs font-medium text-ink">
                    θ | (X = k) ~ Beta(α + k, β + n − k)
                  </div>
                </div>

                <p className="mt-3 text-xs leading-5 text-fg-3">
                  Select any action above to inspect how Athenia transforms this exact passage while
                  retaining page-level attribution.
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-line-subtle pt-3 font-mono text-[11px] text-fg-2">
                <span>Selection scope</span>
                <span>1 theorem · 86 tokens · Page 42</span>
              </div>
            </div>

            {/* Right: Grounded AI Output */}
            <div
              key={active.id}
              className="animate-fade-in flex flex-col justify-between bg-canvas/50 p-5 sm:p-7 lg:col-span-7"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-ink px-2.5 py-1 font-mono text-[11px] font-medium text-white">
                      <span aria-hidden className="size-1.5 rounded-full bg-gold" />
                      {active.label}
                    </span>
                    <span className="text-xs font-medium text-fg-2">{active.modeTag}</span>
                  </div>
                  <PreviewBadge feature="aiChat" />
                </div>

                <h3 className="mt-4 text-[16px] font-semibold leading-6 text-fg">
                  {active.heading}
                </h3>

                <div className="mt-4 space-y-3">
                  {active.blocks.map((block, i) => (
                    <div
                      key={i}
                      className={cn(
                        "rounded-lg border border-line bg-surface p-3.5",
                        block.mono && "overflow-x-auto bg-surface",
                      )}
                    >
                      {block.label && (
                        <p className="mb-1 font-mono text-[11px] font-semibold text-fg-2">
                          {block.label}
                        </p>
                      )}
                      <p
                        className={cn(
                          "leading-6 text-fg",
                          block.mono ? "whitespace-nowrap font-mono text-xs" : "text-[13px]",
                        )}
                      >
                        {block.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Verifiable Citations Footer */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {active.citations.map((cite) => (
                    <span
                      key={cite}
                      className="inline-flex items-center gap-1.5 rounded-full border border-gold-line bg-gold-tint px-2.5 py-0.5 font-mono text-[11px] font-medium text-gold-ink"
                    >
                      <BookOpenCheck className="size-3" aria-hidden />
                      Source: {cite}
                    </span>
                  ))}
                </div>
                <span className="font-mono text-[10px] text-fg-3">Zero ungrounded claims</span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
