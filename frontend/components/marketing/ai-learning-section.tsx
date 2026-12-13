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
import { AnimatePresence, motion } from "motion/react";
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
    modeTag: "Step-by-step explanation",
    heading: "How the Power Rule finds derivatives in one step",
    blocks: [
      {
        label: "1 · Bring the exponent down",
        text: "Take the power n and place it in front as a multiplier of x.",
      },
      {
        label: "2 · Subtract 1 from the exponent",
        text: "d/dx (xⁿ) = n · xⁿ⁻¹    →    Example: d/dx (x³) = 3x²",
        mono: true,
      },
      {
        label: "3 · What it means",
        text: "At any point x, the derivative f'(x) gives the exact slope of the curve. At x = 2, the slope of x³ is 3(2²) = 12.",
      },
    ],
    citations: ["MATH 101 · Ch. 3 · Page 14", "§3.1 Rule 3.1"],
  },
  {
    id: "summarize",
    label: "Summarize",
    icon: FileText,
    modeTag: "3-point synthesis",
    heading: "Quick summary · §3.1 The Power Rule",
    blocks: [
      {
        text: "• For any power function f(x) = xⁿ, its derivative is f'(x) = n · xⁿ⁻¹.",
      },
      {
        text: "• Constants disappear when differentiated: d/dx(c) = 0, and d/dx(a·xⁿ) = a·n·xⁿ⁻¹.",
      },
      {
        text: "• You can differentiate polynomials term by term: d/dx(x² + 4x + 5) = 2x + 4.",
      },
    ],
    citations: ["MATH 101 · Ch. 3 · Page 14", "§3.1 Core Properties"],
  },
  {
    id: "simplify",
    label: "Simplify",
    icon: Feather,
    modeTag: "Intuition first",
    heading: "Plain-language mental model",
    blocks: [
      {
        label: "Think of a derivative as your car's speedometer",
        text: "If f(x) tells you how far you have traveled at time x, then f'(x) tells you your exact speed at that instant.",
      },
      {
        label: "Two-second memory trick",
        text: "“Multiply by the power, then lower the power by one.” So x⁴ becomes 4x³, and 5x² becomes 10x.",
      },
    ],
    citations: ["MATH 101 · Ch. 3 · Page 14"],
  },
  {
    id: "quiz",
    label: "Generate Quiz",
    icon: ListChecks,
    modeTag: "Concept check · 1 item",
    heading: "Generated from your highlighted passage",
    blocks: [
      {
        label: "Question · Power Rule",
        text: "What is the derivative of f(x) = 3x² + 5x − 7?",
      },
      {
        label: "Verified answer",
        text: "f'(x) = 6x + 5  (since d/dx(3x²) = 6x, d/dx(5x) = 5, and d/dx(−7) = 0).",
        mono: true,
      },
    ],
    citations: ["MATH 101 · Ch. 3 · Page 14", "Example 3.2 · Page 15"],
  },
  {
    id: "notes",
    label: "Create Study Notes",
    icon: NotebookPen,
    modeTag: "Structured revision card",
    heading: "Study Note · Derivative Power Rule",
    blocks: [
      {
        label: "Core formula",
        text: "d/dx (a · xⁿ) = a · n · xⁿ⁻¹    |    d/dx (c) = 0",
        mono: true,
      },
      {
        label: "Common exam pitfall",
        text: "Don't forget to subtract 1 from the exponent, and remember that a standalone constant (like +7) has derivative 0.",
      },
    ],
    citations: ["MATH 101 · Ch. 3 · Page 14", "§3.1 Exam Tip"],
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
                    MATH 101 · Chapter 3
                  </span>
                  <span className="font-mono text-[11px] text-fg-3">Page 14 / 24</span>
                </div>

                <p className="mt-4 font-mono text-[11px] font-semibold text-fg-2">
                  Rule 3.1 · The Power Rule for Derivatives
                </p>

                <div className="mt-3 rounded-lg border border-gold-line bg-gold-tint p-4">
                  <p className="text-[13px] leading-6 text-fg">
                    For any real number <span className="font-mono text-xs">n</span>, the derivative
                    of <span className="font-mono text-xs">f(x) = xⁿ</span> is found by bringing the
                    exponent in front and reducing the power by 1:
                  </p>
                  <div className="mt-2.5 overflow-x-auto rounded border border-gold-line/80 bg-surface px-3 py-2 font-mono text-xs font-medium text-ink">
                    d/dx (xⁿ) = n · xⁿ⁻¹   (e.g. d/dx (x³) = 3x²)
                  </div>
                </div>

                <p className="mt-3 text-xs leading-5 text-fg-3">
                  Select any action above to see how Athenia explains, summarizes, or quizzes this
                  exact passage with page citations.
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-line-subtle pt-3 font-mono text-[11px] text-fg-2">
                <span>Selection scope</span>
                <span>1 rule · 42 words · Page 14</span>
              </div>
            </div>

            {/* Right: Grounded AI Output */}
            <div className="flex flex-col justify-between bg-canvas/50 p-5 sm:p-7 lg:col-span-7">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-1 flex-col justify-between"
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
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.24,
                            delay: i * 0.05,
                            ease: [0.22, 1, 0.36, 1],
                          }}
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
                        </motion.div>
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
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
