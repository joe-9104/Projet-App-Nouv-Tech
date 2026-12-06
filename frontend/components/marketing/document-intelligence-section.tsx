"use client";

import { useState } from "react";
import {
  BookMarked,
  FileSearch,
  GitBranch,
  Image as ImageIcon,
  Sigma,
} from "lucide-react";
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
      "Preserves Jacobian products, summation bounds, and subscript indices as coherent mathematical units rather than fragmented characters.",
    tag: "∂L / ∂h_k intact",
  },
  {
    icon: ImageIcon,
    key: "figures",
    title: "Figure–Passage Association",
    description:
      "Links empirical plots and architectural diagrams (e.g. Fig 3.4 on page 14) bidirectionally to the paragraphs discussing them.",
    tag: "Fig 3.4 ↔ §3.2",
  },
  {
    icon: GitBranch,
    key: "hierarchy",
    title: "Section Hierarchy",
    description:
      "Retains nested chapter, theorem, and subsection structure so definitions are interpreted inside their surrounding assumptions.",
    tag: "Ch. 3 → §3.2 → Eq. 3.8",
  },
  {
    icon: BookMarked,
    key: "provenance",
    title: "Exact Page-Level Provenance",
    description:
      "Every retrieved passage carries deterministic document ID, section title, and page coordinates for one-click verification.",
    tag: "Page 12 / 28",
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
              <div className="mt-4 rounded-lg border border-line bg-surface p-4">
                <h3 className="text-sm font-semibold text-fg">{current.headline}</h3>
                <p className="mt-1 text-[13px] leading-5 text-fg-2">{current.detail}</p>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line-subtle pt-2.5 font-mono text-[11px]">
                  <span className="text-fg-3">Stage telemetry</span>
                  <span className="truncate font-medium text-fg">{current.outputSpec}</span>
                </div>
              </div>
            </div>

            {/* 4 Ruled Capability Rows */}
            <div className="divide-y divide-line rounded-xl border border-line bg-surface">
              {CAPABILITY_SPECS.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.key}
                    className="flex items-start justify-between gap-4 p-4 sm:px-5"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-fg">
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
                    doc_cs229_lec08 · chunk #042
                  </p>
                </div>
                <Badge tone="success">Indexed · Verifiable</Badge>
              </div>

              <div className="space-y-4 p-4 sm:p-6">
                {/* 1. Section Hierarchy Tree */}
                <div className="rounded-lg border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow text-[10px]">Section Hierarchy</span>
                    <span className="font-mono text-[10px] text-fg-3">depth: 3</span>
                  </div>
                  <div className="mt-2.5 space-y-1.5 font-mono text-xs">
                    <div className="text-fg-2">03 · Gradient Flow in Deep Networks</div>
                    <div className="pl-4 text-fg-2">├─ 3.1 Reverse-Mode Computational Graphs</div>
                    <div className="flex items-center justify-between gap-2 rounded bg-gold-tint px-2 py-1 pl-4 font-semibold text-gold-ink">
                      <span className="truncate">└─ 3.2 Jacobian Products &amp; Stability</span>
                      <span className="shrink-0 text-[10px]">pp. 11–14</span>
                    </div>
                  </div>
                </div>

                {/* 2. Extracted Symbolic Equation Node */}
                <div className="rounded-lg border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow text-[10px]">Extracted Equation Node</span>
                    <span className="font-mono text-[10px] text-gold-ink">type: display_math</span>
                  </div>
                  <div className="mt-2 overflow-x-auto rounded border border-line-subtle bg-canvas px-3 py-2.5 font-mono text-xs text-ink">
                    ∂L / ∂h_k = (∂L / ∂h_L) · ∏_&#123;l=k+1..L&#125; (∂h_l / ∂h_&#123;l-1&#125;)
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px] text-fg-2">
                    <span className="rounded bg-surface-2 px-1.5 py-0.5">symbol: ∂L/∂h_k</span>
                    <span className="rounded bg-surface-2 px-1.5 py-0.5">concept: jacobian-chain-rule</span>
                    <span className="rounded bg-surface-2 px-1.5 py-0.5">ref: Eq. 3.8</span>
                  </div>
                </div>

                {/* 3. Figure–Passage Bidirectional Link */}
                <div className="rounded-lg border border-line bg-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow text-[10px]">Figure–Passage Association</span>
                    <span className="font-mono text-[10px] text-fg-3">cross-page anchor</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded border border-line-subtle bg-canvas p-2.5">
                      <p className="font-mono text-[10px] font-semibold text-fg">Passage · Page 12</p>
                      <p className="mt-1 text-xs leading-4 text-fg-2">
                        “…singular value contraction across 12 sigmoid layers (see Fig. 3.4)…”
                      </p>
                    </div>
                    <div className="rounded border border-gold-line bg-gold-tint/60 p-2.5">
                      <p className="font-mono text-[10px] font-semibold text-gold-ink">
                        Anchored Figure · Page 14
                      </p>
                      <p className="mt-1 text-xs leading-4 text-fg">
                        Fig 3.4: Empirical gradient norm ‖∂L/∂h_k‖₂ by layer depth
                      </p>
                    </div>
                  </div>
                </div>

                {/* 4. Exact Provenance Footer */}
                <div className="overflow-x-auto rounded-lg bg-ink px-4 py-3 font-mono text-[11px] text-side-text">
                  <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                    <span className="text-side-muted">provenance</span>
                    <span>
                      &#123; doc: <span className="text-gold">&quot;lec_08&quot;</span>, section:{" "}
                      <span className="text-gold">&quot;3.2&quot;</span>, page:{" "}
                      <span className="text-gold">12</span>, fig_ref:{" "}
                      <span className="text-gold">&quot;3.4@p14&quot;</span> &#125;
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
