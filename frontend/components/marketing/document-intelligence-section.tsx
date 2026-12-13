"use client";

import { useState } from "react";
import {
  BookMarked,
  FileSearch,
  GitBranch,
  Image as ImageIcon,
  Sigma,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { DocumentStatusBadge, ProcessingRail } from "@/components/documents/document-status";
import { Reveal } from "@/components/motion";
import { Badge } from "@/components/ui/badge";
import type { DocumentUiStatus } from "@/lib/document-status";
import { cn } from "@/lib/utils";

const PIPELINE_STAGES: {
  status: DocumentUiStatus;
  step: string;
  label: string;
  headline: string;
  detail: string;
  outputSpec: string;
}[] = [
  {
    status: "uploaded",
    step: "01",
    label: "Uploaded",
    headline: "Raw academic PDF registered in your library",
    detail:
      "File integrity, MIME signature, and page geometry are verified before extraction begins — keeping multi-lecture course folders clean and deduplicated.",
    outputSpec: "28 pages · 4.2 MB · PDF/A stream verified",
  },
  {
    status: "extracting",
    step: "02",
    label: "Extracting",
    headline: "Equations, figures, and section trees preserved",
    detail:
      "Standard text splitters mangle subscripts and sever figures from their discussion. Athenia extracts structured blocks with hierarchical section headings intact.",
    outputSpec: "§1–§5 hierarchy · 19 math blocks · 6 figure anchors",
  },
  {
    status: "indexing",
    step: "03",
    label: "Indexing",
    headline: "Chunked with exact page and section coordinates",
    detail:
      "Every semantic passage retains its parent chapter, section path, equation tokens, and exact page number so retrieval never drops scholarly provenance.",
    outputSpec: "84 indexed passages · page + section metadata bound",
  },
  {
    status: "ready",
    step: "04",
    label: "Ready",
    headline: "Citation-grade retrieval across your coursework",
    detail:
      "Search queries, AI explanations, and generated quiz diagnostics resolve directly back to the exact page and section of your uploaded course material.",
    outputSpec: "POST /api/documents/search/ · sub-second passage lookup",
  },
];

const CAPABILITY_SPECS = [
  {
    icon: Sigma,
    key: "equations",
    title: "Equation-Aware Extraction",
    description:
      "Preserves formulas, fractions, powers, and square roots cleanly instead of breaking them into garbled text.",
    tag: "x = (−b ± √Δ) / 2a",
  },
  {
    icon: ImageIcon,
    key: "figures",
    title: "Figure–Passage Association",
    description:
      "Links graphs and diagrams (e.g. Fig 2.2 on page 10) directly to the paragraphs explaining them.",
    tag: "Fig 2.2 ↔ §2.2",
  },
  {
    icon: GitBranch,
    key: "hierarchy",
    title: "Section Hierarchy",
    description:
      "Keeps chapters, definitions, and examples organized so every answer stays in the right lesson context.",
    tag: "Ch. 2 → §2.2 → Eq. 2.4",
  },
  {
    icon: BookMarked,
    key: "provenance",
    title: "Exact Page-Level Provenance",
    description:
      "Every retrieved passage carries its exact document, section title, and page number for one-click verification.",
    tag: "Page 8 / 20",
  },
] as const;

export function DocumentIntelligenceSection() {
  const [selectedStage, setSelectedStage] = useState<DocumentUiStatus>("ready");
  const current =
    PIPELINE_STAGES.find((s) => s.status === selectedStage) ?? PIPELINE_STAGES[3];

  return (
    <section
      id="intelligence"
      className="scroll-mt-20 border-b border-line bg-surface py-16 sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8">
        <Reveal>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow mb-2 text-gold-ink">02 · Document Intelligence</p>
              <h2 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.028em] text-fg sm:text-[36px]">
                Built for equations, theorems, and multi-page proofs — not generic prose.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-fg-2">
              University PDFs encode meaning in layout: nested sections, numbered equations, and
              cross-page figures. Athenia indexes structure before answering a single question.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Interactive Pipeline Inspector + 4 Capability Rows */}
          <Reveal delay={0.06} className="space-y-6 lg:col-span-6">
            {/* Interactive Pipeline Card */}
            <div className="rounded-xl border border-line bg-canvas p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div className="flex items-center gap-2.5">
                  <FileSearch className="size-4 text-fg-2" aria-hidden />
                  <span className="text-[13px] font-semibold text-fg">Ingestion Pipeline</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ProcessingRail status={selectedStage} />
                  <DocumentStatusBadge status={selectedStage} />
                </div>
              </div>

              {/* Clickable Pipeline Stepper Buttons: Uploaded → Extracting → Indexing → Ready */}
              <div
                role="tablist"
                aria-label="Document processing stages"
                className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {PIPELINE_STAGES.map((stage) => {
                  const active = stage.status === selectedStage;
                  return (
                    <button
                      key={stage.status}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedStage(stage.status)}
                      className={cn(
                        "flex min-h-10 flex-col items-start rounded-lg border px-3 py-2 text-left transition-all",
                        active
                          ? "border-gold-line bg-gold-tint shadow-xs"
                          : "border-line bg-surface hover:border-[#d4d4d0]",
                      )}
                    >
                      <span className="font-mono text-[10px] text-fg-3">{stage.step}</span>
                      <span
                        className={cn(
                          "mt-0.5 text-xs font-semibold",
                          active ? "text-gold-ink" : "text-fg",
                        )}
                      >
                        {stage.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Stage Detail Readout */}
              <div className="mt-4 overflow-hidden rounded-lg border border-line bg-surface p-4">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={current.status}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <h3 className="text-sm font-semibold text-fg">{current.headline}</h3>
                    <p className="mt-1 text-[13px] leading-5 text-fg-2">{current.detail}</p>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-line-subtle pt-2.5 font-mono text-[11px]">
                      <span className="text-fg-3">Stage telemetry</span>
                      <span className="truncate font-medium text-fg">{current.outputSpec}</span>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* 4 Ruled Capability Rows */}
            <div
              data-gsap-stagger
              className="divide-y divide-line rounded-xl border border-line bg-surface"
            >
              {CAPABILITY_SPECS.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.key}
                    data-gsap-item
                    className="group flex items-start justify-between gap-4 p-4 transition-colors duration-200 hover:bg-canvas/50 sm:px-5"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-fg transition-colors duration-200 group-hover:border-gold-line group-hover:bg-gold-tint/50">
                        <Icon className="size-4" aria-hidden />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[14px] font-semibold text-fg">{cap.title}</h3>
                          <span className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-fg-2">
                            {cap.tag}
                          </span>
                        </div>
                        <p className="mt-1 text-[13px] leading-5 text-fg-2">{cap.description}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Reveal>

          {/* Right Column: Structured Indexed Anatomy Blueprint */}
          <Reveal delay={0.12} className="lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-line bg-canvas shadow-md">
              {/* Blueprint Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className="eyebrow text-[10px]">Indexed Document Record</p>
                  <p className="truncate font-mono text-xs font-semibold text-fg">
                    doc_math101_ch02 · chunk #014
                  </p>
                </div>
                <Badge tone="success">Indexed · Verifiable</Badge>
              </div>

              <div data-gsap-stagger className="space-y-4 p-4 sm:p-6">
                {/* 1. Section Hierarchy Tree */}
                <div data-gsap-item className="rounded-lg border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow text-[10px]">Section Hierarchy</span>
                    <span className="font-mono text-[10px] text-fg-3">depth: 3</span>
                  </div>
                  <div className="mt-2.5 space-y-1.5 font-mono text-xs">
                    <div className="text-fg-2">02 · Quadratic Equations &amp; Functions</div>
                    <div className="pl-4 text-fg-2">├─ 2.1 Standard Form ax² + bx + c = 0</div>
                    <div className="flex items-center justify-between gap-2 rounded bg-gold-tint px-2 py-1 pl-4 font-semibold text-gold-ink">
                      <span className="truncate">└─ 2.2 Discriminant &amp; Real Roots</span>
                      <span className="shrink-0 text-[10px]">pp. 8–10</span>
                    </div>
                  </div>
                </div>

                {/* 2. Extracted Symbolic Equation Node */}
                <div data-gsap-item className="rounded-lg border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow text-[10px]">Extracted Equation Node</span>
                    <span className="font-mono text-[10px] text-gold-ink">type: display_math</span>
                  </div>
                  <div className="mt-2 overflow-x-auto rounded border border-line-subtle bg-canvas px-3 py-2.5 font-mono text-xs text-ink">
                    Δ = b² − 4ac   ⇒   x = (−b ± √Δ) / 2a
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px] text-fg-2">
                    <span className="rounded bg-surface-2 px-1.5 py-0.5">symbol: Δ</span>
                    <span className="rounded bg-surface-2 px-1.5 py-0.5">concept: quadratic-formula</span>
                    <span className="rounded bg-surface-2 px-1.5 py-0.5">ref: Eq. 2.4</span>
                  </div>
                </div>

                {/* 3. Figure–Passage Bidirectional Link with Grounded Golden Connector */}
                <div data-gsap-item className="rounded-lg border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow text-[10px]">Figure–Passage Association</span>
                    <span className="font-mono text-[10px] text-fg-3">cross-page anchor</span>
                  </div>
                  <div className="relative mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded border border-line-subtle bg-canvas p-2.5">
                      <p className="font-mono text-[10px] font-semibold text-fg">Passage · Page 8</p>
                      <p className="mt-1 text-xs leading-4 text-fg-2">
                        “…when Δ &gt; 0, the parabola intersects the x-axis at two roots (see Fig. 2.2)…”
                      </p>
                    </div>
                    <div className="rounded border border-gold-line bg-gold-tint/60 p-2.5">
                      <p className="font-mono text-[10px] font-semibold text-gold-ink">
                        Anchored Figure · Page 10
                      </p>
                      <p className="mt-1 text-xs leading-4 text-fg">
                        Fig 2.2: Parabola y = x² − 5x + 6 with roots at x = 2 and x = 3
                      </p>
                    </div>
                  </div>
                  {/* Progressive Golden Provenance Connector Line */}
                  <svg
                    viewBox="0 0 360 18"
                    fill="none"
                    aria-hidden="true"
                    className="mt-2.5 h-4 w-full overflow-visible"
                  >
                    <line x1="12" y1="9" x2="348" y2="9" stroke="#E5E4DF" strokeWidth="1" strokeDasharray="3 4" />
                    <path
                      data-gsap-svg-draw
                      d="M 12 9 L 348 9"
                      stroke="#D9A441"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <circle cx="12" cy="9" r="3" fill="#F5B91B" />
                    <circle cx="180" cy="9" r="3.5" fill="#111214" stroke="#F5B91B" strokeWidth="1.4" />
                    <circle cx="348" cy="9" r="3" fill="#F5B91B" />
                  </svg>
                </div>

                {/* 4. Exact Provenance Footer */}
                <div data-gsap-item className="overflow-x-auto rounded-lg bg-ink px-4 py-3 font-mono text-[11px] text-side-text">
                  <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                    <span className="text-side-muted">provenance</span>
                    <span>
                      &#123; doc: <span className="text-gold">&quot;math101_ch02&quot;</span>, section:{" "}
                      <span className="text-gold">&quot;2.2&quot;</span>, page:{" "}
                      <span className="text-gold">8</span>, fig_ref:{" "}
                      <span className="text-gold">&quot;2.2@p10&quot;</span> &#125;
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
