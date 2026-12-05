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
import {
  previewConcepts,
  previewQuiz,
  previewRecommendations,
  previewWeeklyObjectives,
} from "@/mocks/learning";
import type { Priority } from "@/types/learning";

/* ──────────────────────────────────────────────────────────────
   Tab 1: Interactive AI Study Workspace
   ────────────────────────────────────────────────────────────── */
const WORKSPACE_PASSAGES = [
  {
    id: "p12",
    citeLabel: "Page 12 · §3.2",
    section: "§3.2 Jacobian Products & Numerical Stability",
    page: 12,
    formula: "‖∂L / ∂h_k‖ ≤ ‖∂L / ∂h_L‖ · ∏ σ_max(∂h_l / ∂h_{l-1})",
    excerpt:
      "Repeated multiplication of layer Jacobians whose largest singular values satisfy σ_max < 1 shrinks gradient norm exponentially with depth L − k.",
    insight:
      "Notice the bound is multiplicative across depth: if σ_max ≤ 0.25 (saturated sigmoid), 10 layers attenuate the gradient by ~10⁻⁶.",
  },
  {
    id: "p15",
    citeLabel: "Page 15 · §4.1",
    section: "§4.1 Non-Saturating Rectifiers (ReLU)",
    page: 15,
    formula: "∂ReLU(z) / ∂z = 1  for z > 0,   0  for z < 0",
    excerpt:
      "On the active half-space z > 0, the rectifier derivative equals 1 identically, preventing activation-induced contraction in the Jacobian product.",
    insight:
      "Active ReLU units pass upstream gradients unattenuated, though inactive units (z < 0) carry zero local gradient.",
  },
  {
    id: "p16",
    citeLabel: "Page 16 · §5.1",
    section: "§5.1 Residual Skip Connections",
    page: 16,
    formula: "y = F(x) + x   ⇒   ∂y / ∂x = ∂F(x) / ∂x + I",
    excerpt:
      "Adding an identity shortcut shifts the block Jacobian spectrum by +I, ensuring gradient signal propagates directly to early layers even when ∂F/∂x is small.",
    insight:
      "The +I identity term creates an unimpeded gradient highway from the scalar loss directly back to early residual blocks.",
  },
] as const;

export function WorkspacePreviewTab() {
  const [activeId, setActiveId] = useState<string>("p12");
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
              CS 229 · Lecture 08 — Backpropagation &amp; Gradient Flow
            </p>
          </div>
          <span className="rounded border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] tabular text-fg-2">
            Viewing Page {activePassage.page} / 28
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
              Verified against CS 229 Lecture 08 ({activePassage.section})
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
  previewQuiz.questions[3], // q4: Vanishing Gradients
  previewQuiz.questions[5], // q6: Residual Skip Connections
  previewQuiz.questions[2], // q3: Jacobian Chain Rule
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
              {previewQuiz.courseCode}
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
const GRAPH_NODE_COORDS: Record<string, { x: number; y: number; short: string }> = {
  "computational-graphs": { x: 85, y: 65, short: "Comp. Graphs" },
  "reverse-mode-ad": { x: 245, y: 65, short: "Reverse-Mode AD" },
  "jacobian-chain-rule": { x: 415, y: 115, short: "Jacobian Chain" },
  "vanishing-gradients": { x: 255, y: 185, short: "Vanishing Grad." },
  "residual-connections": { x: 435, y: 225, short: "Residual Skip" },
  regularization: { x: 105, y: 205, short: "Regularization" },
  "bias-variance": { x: 105, y: 285, short: "Bias–Variance" },
};

const GRAPH_EDGES: [string, string][] = [
  ["computational-graphs", "reverse-mode-ad"],
  ["reverse-mode-ad", "jacobian-chain-rule"],
  ["jacobian-chain-rule", "vanishing-gradients"],
  ["vanishing-gradients", "residual-connections"],
  ["jacobian-chain-rule", "residual-connections"],
  ["regularization", "bias-variance"],
];

export function KnowledgeMapPreviewTab() {
  const csConcepts = previewConcepts.filter((c) => c.id in GRAPH_NODE_COORDS);
  const [selectedId, setSelectedId] = useState<string>("jacobian-chain-rule");

  const active = csConcepts.find((c) => c.id === selectedId) ?? csConcepts[0];
  const activeState = masteryState(active.accuracy, active.observations);

  return (
    <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-12 lg:divide-x lg:divide-y-0">
      {/* Left: Interactive SVG Concept Graph */}
      <div className="p-4 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
          <div>
            <p className="eyebrow text-[10px]">Concept Dependency Graph · CS 229</p>
            <p className="text-xs text-fg-2">Click any node to inspect mastery &amp; evidence</p>
          </div>
          <PreviewBadge feature="analytics" />
        </div>

        <div className="mt-3 overflow-hidden rounded-lg border border-line bg-canvas p-2">
          <svg
            viewBox="0 0 540 335"
            className="h-auto w-full select-none"
            role="group"
            aria-label="CS 229 concept prerequisite map"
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
            <span className="font-mono text-[11px] text-fg-3">CS 229</span>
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
const PRIORITY_FILTERS: { value: "all" | Priority; label: string }[] = [
  { value: "all", label: "All Sessions" },
  { value: "high", label: "High Priority" },
  { value: "medium", label: "Targeted" },
  { value: "diagnostic", label: "Diagnostics" },
];

export function StudyPlanPreviewTab() {
  const [filter, setFilter] = useState<"all" | Priority>("all");
  const [completedObjectives, setCompletedObjectives] = useState<Record<string, boolean>>({
    o2: true,
  });

  const filtered =
    filter === "all"
      ? previewRecommendations
      : previewRecommendations.filter((r) => r.priority === filter);

  const doneCount = previewWeeklyObjectives.filter((o) => completedObjectives[o.id]).length;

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
              {doneCount} / {previewWeeklyObjectives.length} complete
            </span>
          </div>

          <p className="mt-3 text-xs leading-5 text-fg-2">
            Check off study milestones below to test client-side goal tracking:
          </p>

          <ul className="mt-3 space-y-2">
            {previewWeeklyObjectives.map((obj) => {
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
