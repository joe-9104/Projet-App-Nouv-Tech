"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { ConfidenceMeter, MasteryBadge } from "@/components/analytics/mastery-badges";
import { PreviewBadge } from "@/components/preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MASTERY_META, masteryState } from "@/lib/mastery";
import { cn } from "@/lib/utils";
import type { ConfidenceLevel, Priority } from "@/types/learning";

/* ──────────────────────────────────────────────────────────────
   Tab 1: Interactive AI Study Workspace
   ────────────────────────────────────────────────────────────── */
const WORKSPACE_PASSAGES = [
  {
    id: "p8",
    citeLabel: "Page 8 · §2.2",
    section: "§2.2 Quadratic Formula & Discriminant",
    page: 8,
    formula: "Δ = b² − 4ac   ⇒   x = (−b ± √Δ) / 2a",
    excerpt:
      "The sign of the discriminant Δ immediately determines whether ax² + bx + c = 0 has two real roots (Δ > 0), one repeated root (Δ = 0), or no real roots (Δ < 0).",
    insight:
      "Example: For x² − 5x + 6 = 0, a = 1, b = −5, c = 6, so Δ = 25 − 24 = 1 > 0, giving x = 2 and x = 3.",
  },
  {
    id: "p14",
    citeLabel: "Page 14 · §3.1",
    section: "§3.1 Derivative Power Rule",
    page: 14,
    formula: "f(x) = xⁿ   ⇒   f'(x) = n · xⁿ⁻¹",
    excerpt:
      "To differentiate any power of x, bring the exponent down as a coefficient and subtract 1 from the exponent.",
    insight:
      "Example: For f(x) = 3x² + 5x − 7, differentiating term by term gives f'(x) = 6x + 5 (constants become 0).",
  },
  {
    id: "p18",
    citeLabel: "Page 18 · §4.1",
    section: "§4.1 Area Under a Curve (Definite Integral)",
    page: 18,
    formula: "∫ₐᵇ f(x) dx = F(b) − F(a)",
    excerpt:
      "By the Fundamental Theorem of Calculus, the area under f(x) from a to b equals the difference of an antiderivative F at the endpoints.",
    insight:
      "Example: ∫₀² 2x dx = [x²]₀² = 2² − 0² = 4, which matches the area of a triangle of base 2 and height 4.",
  },
] as const;

export function WorkspacePreviewTab() {
  const [activeId, setActiveId] = useState<string>("p8");
  const activePassage =
    WORKSPACE_PASSAGES.find((p) => p.id === activeId) ?? WORKSPACE_PASSAGES[0];

  return (
    <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
      {/* Reader Column */}
      <div className="p-4 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
          <div>
            <p className="eyebrow text-[10px]">Document Reader</p>
            <p className="text-[13px] font-semibold text-fg">
              MATH 101 · Algebra &amp; Calculus Essentials
            </p>
          </div>
          <span className="rounded border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] tabular text-fg-2">
            Viewing Page {activePassage.page} / 20
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {WORKSPACE_PASSAGES.map((p) => {
            const highlighted = p.id === activeId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveId(p.id)}
                className={cn(
                  "w-full rounded-lg border p-3.5 text-left transition-all",
                  highlighted
                    ? "border-gold-line bg-gold-tint ring-2 ring-gold/35"
                    : "border-line bg-surface hover:border-[#d2d2ce] hover:bg-canvas/50",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-fg">{p.section}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-mono text-[10px] font-medium",
                      highlighted ? "bg-gold/25 text-gold-ink" : "bg-surface-2 text-fg-3",
                    )}
                  >
                    p. {p.page}
                  </span>
                </div>
                <div className="mt-2 overflow-x-auto rounded border border-line/70 bg-surface px-2.5 py-1.5 font-mono text-[11.5px] text-ink">
                  <span className="whitespace-nowrap">{p.formula}</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-fg-2">{p.excerpt}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grounded Assistant Column */}
      <div className="flex flex-col justify-between bg-canvas/45 p-4 sm:p-6 lg:col-span-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-fg">
              <Sparkles className="size-3.5 text-gold-ink" aria-hidden />
              Citation-Linked Synthesis
            </span>
            <PreviewBadge feature="aiChat" />
          </div>

          <p className="mt-3 text-xs leading-5 text-fg-2">
            Click any citation pill below (or passage on the left) to jump to its exact page and
            verify the mathematical context:
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {WORKSPACE_PASSAGES.map((p) => {
              const active = p.id === activeId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveId(p.id)}
                  className={cn(
                    "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors",
                    active
                      ? "border-gold-line bg-gold-tint text-gold-ink shadow-xs"
                      : "border-line bg-surface text-fg-2 hover:border-gold-line hover:text-fg",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("size-1.5 rounded-full", active ? "bg-gold" : "bg-fg-3")}
                  />
                  Source: {p.citeLabel}
                </button>
              );
            })}
          </div>

          <div className="mt-4 rounded-lg border border-line bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-2">
              <span className="font-mono text-[11px] font-semibold text-gold-ink">
                Grounded Commentary · {activePassage.citeLabel}
              </span>
              <BookOpen className="size-3.5 text-fg-3" aria-hidden />
            </div>
            <p className="mt-2.5 text-[13px] leading-6 text-fg">{activePassage.insight}</p>
            <p className="mt-2 font-mono text-[11px] text-fg-3">
              Verified against MATH 101 ({activePassage.section})
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5 text-xs">
          <span className="text-fg-2">Ready to study with your own PDFs?</span>
          <Button variant="secondary" size="sm" asChild>
            <Link href="/register">
              Open workspace
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Tab 2: Interactive Quiz & Error Diagnosis
   ────────────────────────────────────────────────────────────── */
const FEATURED_QUESTIONS = [
  {
    id: "q-math-1",
    concept: "Quadratic Formula",
    prompt: "What are the real solutions of the equation x² − 5x + 6 = 0?",
    options: [
      { id: "A", text: "x = 2 and x = 3" },
      { id: "B", text: "x = −2 and x = −3" },
      { id: "C", text: "x = 1 and x = 6" },
      { id: "D", text: "No real solutions" },
    ],
    correctId: "A",
    explanation:
      "Using the discriminant Δ = (−5)² − 4(1)(6) = 1, we get x = (5 ± 1) / 2, which gives x = 2 and x = 3 (and indeed (x − 2)(x − 3) = x² − 5x + 6).",
    source: { page: 8, section: "§2.2 Quadratic Formula" },
  },
  {
    id: "q-math-2",
    concept: "Derivatives & Slopes",
    prompt: "Using the power rule, what is the derivative f'(x) of f(x) = 3x² + 5x − 7?",
    options: [
      { id: "A", text: "3x + 5" },
      { id: "B", text: "6x + 5" },
      { id: "C", text: "6x² + 5" },
      { id: "D", text: "6x + 5 − 7" },
    ],
    correctId: "B",
    explanation:
      "Differentiating term by term: d/dx(3x²) = 6x, d/dx(5x) = 5, and the derivative of the constant −7 is 0, giving f'(x) = 6x + 5.",
    source: { page: 14, section: "§3.1 Derivative Power Rule" },
  },
  {
    id: "q-math-3",
    concept: "Integrals",
    prompt: "What is the value of the definite integral ∫₀² 2x dx?",
    options: [
      { id: "A", text: "2" },
      { id: "B", text: "4" },
      { id: "C", text: "6" },
      { id: "D", text: "8" },
    ],
    correctId: "B",
    explanation:
      "An antiderivative of 2x is x². Evaluating [x²] from 0 to 2 gives 2² − 0² = 4.",
    source: { page: 18, section: "§4.1 Area Under a Curve" },
  },
];

export function QuizPreviewTab() {
  const [qIdx, setQIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const question = FEATURED_QUESTIONS[qIdx] ?? FEATURED_QUESTIONS[0];
  const selectedOption = answers[question.id] ?? null;
  const isCorrect = selectedOption !== null && selectedOption === question.correctId;

  return (
    <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
      {/* Left: Interactive Question Card */}
      <div className="p-4 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
          <div className="flex items-center gap-2">
            <span className="rounded bg-ink px-2 py-0.5 font-mono text-[11px] font-medium text-white">
              MATH 101
            </span>
            <span className="text-xs font-medium text-fg-2">Concept: {question.concept}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {FEATURED_QUESTIONS.map((q, idx) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setQIdx(idx)}
                className={cn(
                  "min-h-8 rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors",
                  idx === qIdx
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-canvas text-fg-2 hover:text-fg",
                )}
              >
                Q{idx + 1}
              </button>
            ))}
          </div>
        </div>

        <h4 className="mt-4 text-[15px] font-semibold leading-6 text-fg">{question.prompt}</h4>
        <p className="mt-1 text-xs text-fg-3">
          Select an option below to inspect Athenia’s instant error diagnosis and source citation:
        </p>

        <div className="mt-4 space-y-2" role="radiogroup" aria-label={question.prompt}>
          {question.options.map((opt) => {
            const isChosen = selectedOption === opt.id;
            const showCorrect = selectedOption !== null && opt.id === question.correctId;
            const showWrong = isChosen && !isCorrect;

            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isChosen}
                onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: opt.id }))}
                className={cn(
                  "flex min-h-11 w-full items-start gap-3 rounded-lg border p-3 text-left text-[13px] leading-5 transition-all",
                  showCorrect && "border-[#cfe6de] bg-success-bg text-fg",
                  showWrong && "border-[#f0d3cf] bg-danger-bg text-fg",
                  !showCorrect &&
                    !showWrong &&
                    "border-line bg-surface text-fg hover:border-[#d2d2ce] hover:bg-canvas/60",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded font-mono text-xs font-semibold",
                    showCorrect && "bg-success text-white",
                    showWrong && "bg-danger text-white",
                    !showCorrect && !showWrong && "border border-line bg-canvas text-fg-2",
                  )}
                >
                  {opt.id}
                </span>
                <span className="flex-1">{opt.text}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Grounded Explanation & Learner Model Update */}
      <div className="flex flex-col justify-between bg-canvas/45 p-4 sm:p-6 lg:col-span-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
            <span className="text-[13px] font-semibold text-fg">Diagnostic Feedback</span>
            <PreviewBadge feature="quizzes" />
          </div>

          {selectedOption === null ? (
            <div className="mt-6 rounded-lg border border-dashed border-line bg-surface p-5 text-center">
              <p className="text-[13px] font-medium text-fg">Awaiting your response</p>
              <p className="mt-1 text-xs leading-5 text-fg-2">
                Choose any answer choice (A–D) on the left to reveal the page-cited explanation and
                live concept calibration.
              </p>
            </div>
          ) : (
            <div className="animate-fade-in mt-4 space-y-3.5">
              <div
                className={cn(
                  "flex items-center justify-between rounded-lg border px-3.5 py-2.5",
                  isCorrect
                    ? "border-[#cfe6de] bg-success-bg text-success"
                    : "border-[#f0d3cf] bg-danger-bg text-danger-ink",
                )}
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold">
                  {isCorrect ? (
                    <>
                      <CheckCircle2 className="size-4" aria-hidden />
                      Correct — Option {question.correctId}
                    </>
                  ) : (
                    <>
                      <XCircle className="size-4" aria-hidden />
                      Incorrect (You chose {selectedOption}; correct is {question.correctId})
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => {
                      const next = { ...prev };
                      delete next[question.id];
                      return next;
                    })
                  }
                  className="inline-flex items-center gap-1 font-mono text-[11px] underline underline-offset-2"
                >
                  <RotateCcw className="size-3" aria-hidden />
                  Reset
                </button>
              </div>

              <div className="rounded-lg border border-line bg-surface p-4">
                <p className="eyebrow text-[10px]">Grounded Explanation</p>
                <p className="mt-1.5 text-[13px] leading-6 text-fg">{question.explanation}</p>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold-line bg-gold-tint px-2.5 py-0.5 font-mono text-[11px] font-medium text-gold-ink">
                  <span aria-hidden className="size-1.5 rounded-full bg-gold" />
                  Source: Page {question.source.page} · {question.source.section}
                </div>
              </div>

              <div className="rounded-lg border border-line bg-surface p-3.5 text-xs">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-fg-3">
                  Epistemic Update · {question.concept}
                </p>
                <p className="mt-1 leading-5 text-fg-2">
                  {isCorrect
                    ? "Observation +1 recorded. Positive evidence reinforces mastery and strengthens confidence."
                    : `Error logged against ${question.concept}. Athenia links Page ${question.source.page} for targeted review.`}
                </p>
              </div>
            </div>
          )}
        </div>

        <p className="mt-4 border-t border-line pt-3 font-mono text-[11px] text-fg-3">
          Scored locally in browser · Every item cites its source section
        </p>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Tab 3: Interactive Knowledge Map
   ────────────────────────────────────────────────────────────── */
const SIMPLE_MATH_CONCEPTS: {
  id: string;
  name: string;
  accuracy: number | null;
  observations: number;
  confidence: ConfidenceLevel;
  recent: number[];
  related: string[];
}[] = [
  {
    id: "linear-equations",
    name: "Linear Equations",
    accuracy: 92,
    observations: 12,
    confidence: "high",
    recent: [85, 90, 100],
    related: ["quadratic-formula", "functions-graphs"],
  },
  {
    id: "quadratic-formula",
    name: "Quadratic Formula",
    accuracy: 68,
    observations: 7,
    confidence: "moderate",
    recent: [60, 70, 75],
    related: ["linear-equations", "functions-graphs"],
  },
  {
    id: "functions-graphs",
    name: "Functions & Graphs",
    accuracy: 84,
    observations: 9,
    confidence: "high",
    recent: [80, 85, 88],
    related: ["linear-equations", "limits", "derivatives"],
  },
  {
    id: "limits",
    name: "Limits",
    accuracy: 72,
    observations: 5,
    confidence: "moderate",
    recent: [65, 75, 78],
    related: ["functions-graphs", "derivatives"],
  },
  {
    id: "derivatives",
    name: "Derivatives & Slopes",
    accuracy: 46,
    observations: 5,
    confidence: "moderate",
    recent: [40, 45, 52],
    related: ["limits", "integrals"],
  },
  {
    id: "integrals",
    name: "Integrals",
    accuracy: null,
    observations: 1,
    confidence: "insufficient",
    recent: [],
    related: ["derivatives"],
  },
];

const GRAPH_NODE_COORDS: Record<string, { x: number; y: number; short: string }> = {
  "linear-equations": { x: 90, y: 75, short: "Linear Eq." },
  "quadratic-formula": { x: 260, y: 75, short: "Quadratic Eq." },
  "functions-graphs": { x: 175, y: 170, short: "Functions" },
  limits: { x: 350, y: 155, short: "Limits" },
  derivatives: { x: 315, y: 255, short: "Derivatives" },
  integrals: { x: 455, y: 255, short: "Integrals" },
};

const GRAPH_EDGES: [string, string][] = [
  ["linear-equations", "quadratic-formula"],
  ["linear-equations", "functions-graphs"],
  ["quadratic-formula", "functions-graphs"],
  ["functions-graphs", "limits"],
  ["limits", "derivatives"],
  ["derivatives", "integrals"],
];

export function KnowledgeMapPreviewTab() {
  const csConcepts = SIMPLE_MATH_CONCEPTS;
  const [selectedId, setSelectedId] = useState<string>("quadratic-formula");

  const active = csConcepts.find((c) => c.id === selectedId) ?? csConcepts[0];
  const activeState = masteryState(active.accuracy, active.observations);

  return (
    <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
      {/* Left: Interactive SVG Concept Graph */}
      <div className="p-4 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
          <div>
            <p className="eyebrow text-[10px]">Concept Dependency Graph · MATH 101</p>
            <p className="text-xs text-fg-2">Click any node to inspect mastery &amp; evidence</p>
          </div>
          <PreviewBadge feature="analytics" />
        </div>

        <div className="mt-3 overflow-hidden rounded-lg border border-line bg-canvas p-2">
          <svg
            viewBox="0 0 540 335"
            className="h-auto w-full select-none"
            role="group"
            aria-label="MATH 101 concept prerequisite map"
          >
            {/* Directed prerequisite edges */}
            {GRAPH_EDGES.map(([from, to]) => {
              const a = GRAPH_NODE_COORDS[from];
              const b = GRAPH_NODE_COORDS[to];
              const highlighted = selectedId === from || selectedId === to;
              return (
                <line
                  key={`${from}-${to}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={highlighted ? "#F5B91B" : "#D4D4D0"}
                  strokeWidth={highlighted ? 2.2 : 1.4}
                />
              );
            })}

            {/* Interactive Concept Nodes */}
            {csConcepts.map((c) => {
              const pos = GRAPH_NODE_COORDS[c.id];
              const st = masteryState(c.accuracy, c.observations);
              const isSelected = c.id === selectedId;
              const isUnknown = st === "unknown";
              const dotFill =
                st === "high"
                  ? "#27866B"
                  : st === "developing"
                    ? "#D49A37"
                    : st === "low"
                      ? "#C96B61"
                      : "transparent";

              return (
                <g
                  key={c.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => setSelectedId(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(c.id);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${c.name}: ${MASTERY_META[st].label}`}
                  className="cursor-pointer outline-none"
                >
                  <rect
                    x={-68}
                    y={-20}
                    width={136}
                    height={40}
                    rx={8}
                    fill={isSelected ? "#FFF8E6" : "#FFFFFF"}
                    stroke={isSelected ? "#F5B91B" : "#D8D8D4"}
                    strokeWidth={isSelected ? 2 : 1.2}
                    strokeDasharray={isUnknown ? "4 3" : undefined}
                  />
                  <circle
                    cx={-50}
                    cy={0}
                    r={4.5}
                    fill={dotFill}
                    stroke={isUnknown ? "#8E9199" : dotFill}
                    strokeWidth={1.5}
                    strokeDasharray={isUnknown ? "2 2" : undefined}
                  />
                  <text
                    x={-38}
                    y={-2}
                    fontSize={10.5}
                    fontWeight={600}
                    fill="#191A1D"
                    fontFamily="var(--font-sans)"
                  >
                    {pos.short}
                  </text>
                  <text
                    x={-38}
                    y={11}
                    fontSize={9.5}
                    fill="#6A6E77"
                    fontFamily="var(--font-mono)"
                  >
                    {c.accuracy === null ? `— · ${c.observations} obs` : `${c.accuracy}% · ${c.observations} obs`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Right: Selected Concept Inspector */}
      <div className="flex flex-col justify-between bg-canvas/45 p-4 sm:p-6 lg:col-span-5">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-3">
            <span className="eyebrow text-[10px]">Selected Node Inspector</span>
            <span className="font-mono text-[11px] text-fg-3">MATH 101</span>
          </div>

          <div className="mt-4 rounded-xl border border-line bg-surface p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[15px] font-semibold text-fg">{active.name}</h4>
              <MasteryBadge state={activeState} />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line-subtle pt-3">
              <div>
                <p className="text-[11px] text-fg-3">Accuracy</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular text-fg">
                  {active.accuracy === null ? "Uncalibrated" : `${active.accuracy}%`}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-fg-3">Evidence</p>
                <div className="mt-1">
                  <ConfidenceMeter level={active.confidence} />
                </div>
              </div>
            </div>

            {active.recent.length > 0 ? (
              <div className="mt-4 border-t border-line-subtle pt-3">
                <p className="text-[11px] text-fg-3">Recent observation trend</p>
                <div className="mt-2 flex items-center gap-2 font-mono text-xs tabular text-fg">
                  {active.recent.map((score, idx) => (
                    <span
                      key={idx}
                      className="rounded border border-line bg-canvas px-2 py-0.5"
                    >
                      {score}%
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-4 rounded-md border border-dashed border-line bg-canvas px-3 py-2 text-xs text-fg-2">
                Only {active.observations} observations recorded — held in{" "}
                <strong>Unknown</strong> until 3 checks complete.
              </p>
            )}
          </div>

          {/* Connected Prerequisites */}
          <div className="mt-4">
            <p className="eyebrow mb-2 text-[10px]">Connected Concepts</p>
            <div className="flex flex-wrap gap-1.5">
              {active.related
                .filter((relId) => relId in GRAPH_NODE_COORDS)
                .map((relId) => {
                  const target = csConcepts.find((item) => item.id === relId);
                  if (!target) return null;
                  return (
                    <button
                      key={relId}
                      type="button"
                      onClick={() => setSelectedId(relId)}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-fg-2 transition-colors hover:border-gold-line hover:text-fg"
                    >
                      <span>{target.name}</span>
                      <ArrowUpRight className="size-3 text-fg-3" aria-hidden />
                    </button>
                  );
                })}
            </div>
          </div>
        </div>

        <p className="mt-5 border-t border-line pt-3 font-mono text-[11px] text-fg-3">
          Hollow dashed border = Unknown (&lt; 3 observations)
        </p>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Tab 4: Interactive Adaptive Study Plan
   ────────────────────────────────────────────────────────────── */
const SIMPLE_RECOMMENDATIONS: {
  id: string;
  priority: Priority;
  courseId: string;
  minutes: number;
  title: string;
  reason: string;
  objective: string;
}[] = [
  {
    id: "rec-1",
    priority: "high",
    courseId: "MATH 101",
    minutes: 15,
    title: "Practice Derivatives & the Power Rule",
    reason: "46% accuracy across 5 quiz questions — recent errors on negative and constant terms.",
    objective: "Differentiate 5 polynomial functions accurately",
  },
  {
    id: "rec-2",
    priority: "medium",
    courseId: "MATH 101",
    minutes: 12,
    title: "Quadratic Formula & Discriminant Drill",
    reason: "Developing mastery (68% · 7 obs) — quick review to cross the 80% threshold.",
    objective: "Classify Δ > 0, Δ = 0, and Δ < 0 without hints",
  },
  {
    id: "rec-3",
    priority: "diagnostic",
    courseId: "MATH 101",
    minutes: 10,
    title: "Baseline Check: Definite Integrals",
    reason: "Only 1 observation recorded — complete 3 short questions to calibrate your baseline.",
    objective: "Evaluate simple area-under-curve integrals",
  },
];

const SIMPLE_WEEKLY_OBJECTIVES = [
  { id: "o1", label: "Review Chapter 2: Quadratic Equations (Page 8–10)" },
  { id: "o2", label: "Complete 5-question quiz on Derivatives & Slopes" },
  { id: "o3", label: "Summarize Chapter 3 Power Rule notes in Workspace" },
  { id: "o4", label: "Run baseline diagnostic on Definite Integrals" },
];

const PRIORITY_FILTERS: { value: "all" | Priority; label: string }[] = [
  { value: "all", label: "All Sessions" },
  { value: "high", label: "High Priority" },
  { value: "medium", label: "Targeted" },
  { value: "diagnostic", label: "Diagnostics" },
];

export function StudyPlanPreviewTab() {
  const [filter, setFilter] = useState<"all" | Priority>("all");
  const [completedObjectives, setCompletedObjectives] = useState<Record<string, boolean>>({
    o1: true,
  });

  const filtered =
    filter === "all"
      ? SIMPLE_RECOMMENDATIONS
      : SIMPLE_RECOMMENDATIONS.filter((r) => r.priority === filter);

  const doneCount = SIMPLE_WEEKLY_OBJECTIVES.filter((o) => completedObjectives[o.id]).length;

  return (
    <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
      {/* Left: Ranked Recommendations */}
      <div className="p-4 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRIORITY_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                className={cn(
                  "min-h-8 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                  filter === f.value
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-canvas text-fg-2 hover:text-fg",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <PreviewBadge feature="recommendations" />
        </div>

        <ul className="mt-4 space-y-2.5">
          {filtered.map((rec) => (
            <li
              key={rec.id}
              className="rounded-lg border border-line bg-surface p-3.5 transition-colors hover:border-[#d2d2ce]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      rec.priority === "high"
                        ? "danger"
                        : rec.priority === "diagnostic"
                          ? "info"
                          : "gold"
                    }
                  >
                    {rec.priority === "high"
                      ? "High Priority"
                      : rec.priority === "diagnostic"
                        ? "Baseline Diagnostic"
                        : "Targeted Drill"}
                  </Badge>
                  <span className="font-mono text-[11px] uppercase text-fg-3">
                    {rec.courseId}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular text-fg-2">
                  <Clock className="size-3 text-fg-3" aria-hidden />
                  {rec.minutes} min
                </span>
              </div>

              <h4 className="mt-2 text-[14px] font-semibold text-fg">{rec.title}</h4>
              <p className="mt-1 text-xs leading-5 text-fg-2">{rec.reason}</p>
              <p className="mt-2 font-mono text-[11px] text-gold-ink">
                Objective → {rec.objective}
              </p>
            </li>
          ))}
        </ul>
      </div>

      {/* Right: Interactive Weekly Objectives */}
      <div className="flex flex-col justify-between bg-canvas/45 p-4 sm:p-6 lg:col-span-5">
        <div>
          <div className="flex items-center justify-between border-b border-line-subtle pb-3">
            <span className="text-[13px] font-semibold text-fg">Weekly Study Objectives</span>
            <span className="font-mono text-xs font-semibold tabular text-fg-2">
              {doneCount} / {SIMPLE_WEEKLY_OBJECTIVES.length} complete
            </span>
          </div>

          <p className="mt-3 text-xs leading-5 text-fg-2">
            Check off study milestones below to test client-side goal tracking:
          </p>

          <ul className="mt-3 space-y-2">
            {SIMPLE_WEEKLY_OBJECTIVES.map((obj) => {
              const checked = Boolean(completedObjectives[obj.id]);
              return (
                <li key={obj.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() =>
                      setCompletedObjectives((prev) => ({
                        ...prev,
                        [obj.id]: !prev[obj.id],
                      }))
                    }
                    className={cn(
                      "flex min-h-11 w-full items-center gap-3 rounded-lg border p-3 text-left text-[13px] transition-colors",
                      checked
                        ? "border-gold-line bg-gold-tint/65 text-fg-2 line-through"
                        : "border-line bg-surface text-fg hover:bg-canvas",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded border transition-colors",
                        checked ? "border-ink bg-ink text-gold" : "border-line bg-canvas",
                      )}
                    >
                      {checked && <Check className="size-3.5" aria-hidden />}
                    </span>
                    <span>{obj.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-5 rounded-lg border border-line bg-surface p-3.5 text-xs leading-5 text-fg-2">
          <strong className="font-semibold text-fg">Transparent scheduling:</strong> Every study
          block explains the exact mastery % and observation gap that triggered it.
        </div>
      </div>
    </div>
  );
}
