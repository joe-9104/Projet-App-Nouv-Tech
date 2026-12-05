"use client";

import type { ReactNode } from "react";
import { Highlighter, Sparkles } from "lucide-react";
import { DEMO_DOCUMENT_META, type DemoAcademicPage } from "@/features/ai/demo-document";
import type { DocumentHighlight } from "@/features/ai/workspace-types";
import { cn } from "@/lib/utils";

function highlightSearchText(text: string, query: string): ReactNode {
  const q = query.trim();
  if (q.length < 2) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  if (parts.length <= 1) return text;
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={i} className="rounded-xs bg-gold/45 px-0.5 text-ink">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function DemoFigureGraphic({ kind }: { kind: "dag" | "decay-curve" | "residual-block" }) {
  if (kind === "dag") {
    return (
      <svg viewBox="0 0 540 135" className="w-full h-auto" role="img" aria-label="Branched computational graph diagram">
        <rect x="4" y="4" width="532" height="127" rx="8" fill="#F7F7F5" stroke="#E5E5E2" />
        {/* Edges */}
        <path d="M98 68 L185 36 M98 68 L185 100 M255 36 L355 68 M255 100 L355 68 M425 68 L482 68" stroke="#6A6E77" strokeWidth="1.5" fill="none" />
        {/* Reverse dashed adjoints */}
        <path d="M350 56 L260 28 M350 80 L260 108 M180 28 L104 58" stroke="#D9A441" strokeWidth="1.4" strokeDasharray="4 3" fill="none" />
        {/* Nodes */}
        <g fontFamily="JetBrains Mono Variable, monospace" fontSize="11" textAnchor="middle">
          <rect x="34" y="50" width="64" height="36" rx="6" fill="#FFFFFF" stroke="#191A1D" strokeWidth="1.3" />
          <text x="66" y="72" fill="#191A1D">v₁ = h</text>

          <rect x="185" y="18" width="70" height="36" rx="6" fill="#FFFFFF" stroke="#D4D4D0" />
          <text x="220" y="40" fill="#191A1D">u₁ = W₁h</text>

          <rect x="185" y="82" width="70" height="36" rx="6" fill="#FFFFFF" stroke="#D4D4D0" />
          <text x="220" y="104" fill="#191A1D">u₂ = σ(h)</text>

          <rect x="355" y="50" width="70" height="36" rx="6" fill="#FFF8E6" stroke="#EED58F" strokeWidth="1.4" />
          <text x="390" y="72" fill="#191A1D">z = u₁+u₂</text>

          <circle cx="500" cy="68" r="18" fill="#111214" />
          <text x="500" y="72" fill="#F5B91B" fontWeight="600">L</text>
        </g>
        <text x="142" y="22" fontSize="10" fontFamily="JetBrains Mono Variable, monospace" fill="#7A5A10">v̄₁ = J₁ᵀū₁ + J₂ᵀū₂</text>
      </svg>
    );
  }

  if (kind === "decay-curve") {
    return (
      <svg viewBox="0 0 540 168" className="w-full h-auto" role="img" aria-label="Gradient norm across 16 layers chart">
        <rect x="4" y="4" width="532" height="160" rx="8" fill="#F7F7F5" stroke="#E5E5E2" />
        {/* Grid lines */}
        <g stroke="#E5E5E2" strokeWidth="1">
          <line x1="58" y1="28" x2="508" y2="28" />
          <line x1="58" y1="68" x2="508" y2="68" />
          <line x1="58" y1="108" x2="508" y2="108" />
          <line x1="58" y1="138" x2="508" y2="138" />
        </g>
        {/* Y labels */}
        <g fontFamily="JetBrains Mono Variable, monospace" fontSize="10" fill="#6A6E77" textAnchor="end">
          <text x="50" y="32">10⁰</text>
          <text x="50" y="72">10⁻²</text>
          <text x="50" y="112">10⁻⁴</text>
          <text x="50" y="141">10⁻⁶</text>
        </g>
        {/* Curves: Layer 16 (left) -> Layer 1 (right) */}
        {/* Residual Pre-LN: flat near 10^0 */}
        <path d="M62 31 C 180 30, 340 34, 502 36" fill="none" stroke="#27866B" strokeWidth="2.2" />
        {/* ReLU + He Init: mild drift */}
        <path d="M62 33 C 190 42, 350 54, 502 64" fill="none" stroke="#111214" strokeWidth="1.8" strokeDasharray="5 3" />
        {/* Sigmoid: steep exponential decay */}
        <path d="M62 34 C 170 66, 330 112, 502 137" fill="none" stroke="#C96B61" strokeWidth="2.2" />

        {/* Legend */}
        <g fontFamily="Inter Variable, sans-serif" fontSize="10.5" fontWeight="500">
          <circle cx="348" cy="22" r="3.5" fill="#27866B" />
          <text x="357" y="25" fill="#191A1D">ResNet (I + ∂F/∂h)</text>
          <circle cx="348" cy="40" r="3.5" fill="#111214" />
          <text x="357" y="43" fill="#191A1D">ReLU (He init)</text>
          <circle cx="348" cy="58" r="3.5" fill="#C96B61" />
          <text x="357" y="61" fill="#A4574F">Sigmoid (σ_max ≤ 0.25)</text>
        </g>
        {/* X axis */}
        <g fontFamily="JetBrains Mono Variable, monospace" fontSize="10" fill="#6A6E77">
          <text x="62" y="155">Layer 16 (Output)</text>
          <text x="260" y="155" textAnchor="middle">Layer 8</text>
          <text x="502" y="155" textAnchor="end">Layer 1 (Input)</text>
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 540 130" className="w-full h-auto" role="img" aria-label="Residual block identity skip connection">
      <rect x="4" y="4" width="532" height="122" rx="8" fill="#F7F7F5" stroke="#E5E5E2" />
      {/* Identity top highway */}
      <path d="M88 66 L88 26 L418 26 L418 52" fill="none" stroke="#F5B91B" strokeWidth="2.4" />
      {/* Main F_l branch */}
      <path d="M52 66 L158 66 M262 66 L305 66 M375 66 L404 66 M432 66 L492 66" fill="none" stroke="#191A1D" strokeWidth="1.6" />
      <g fontFamily="JetBrains Mono Variable, monospace" fontSize="11" textAnchor="middle">
        <text x="36" y="70" fill="#191A1D">h_{"{l-1}"}</text>
        <rect x="158" y="48" width="104" height="36" rx="6" fill="#FFFFFF" stroke="#D4D4D0" />
        <text x="210" y="70" fill="#191A1D">W₁ → LN → ReLU</text>
        <rect x="305" y="48" width="70" height="36" rx="6" fill="#FFFFFF" stroke="#D4D4D0" />
        <text x="340" y="70" fill="#191A1D">W₂</text>
        <circle cx="418" cy="66" r="14" fill="#FFF8E6" stroke="#D9A441" strokeWidth="1.6" />
        <text x="418" y="70" fill="#191A1D" fontWeight="700">+</text>
        <text x="510" y="70" fill="#191A1D">h_l</text>
        <text x="255" y="20" fill="#7A5A10" fontSize="10.5">Identity gradient highway (+I)</text>
      </g>
    </svg>
  );
}

interface DemoAcademicPageCardProps {
  page: DemoAcademicPage;
  scale: number;
  isFlashed: boolean;
  searchQuery: string;
  pageHighlights: DocumentHighlight[];
  onAskHighlight: (hl: DocumentHighlight) => void;
  registerPageEl: (pageNumber: number, el: HTMLDivElement | null) => void;
}

export function DemoAcademicPageCard({
  page,
  scale,
  isFlashed,
  searchQuery,
  pageHighlights,
  onAskHighlight,
  registerPageEl,
}: DemoAcademicPageCardProps) {
  const baseWidth = 650;
  const scaledWidth = Math.round(baseWidth * scale);

  return (
    <div
      ref={(el) => registerPageEl(page.pageNumber, el)}
      data-page-number={page.pageNumber}
      className="flex w-full flex-col items-center"
    >
      <article
        style={{
          maxWidth: `${scaledWidth}px`,
          fontSize: `${Math.round(14 * scale * 10) / 10}px`,
        }}
        className={cn(
          "relative w-full rounded-md border bg-white px-7 py-7 text-fg shadow-sm transition-[box-shadow,border-color] duration-300 sm:px-10 sm:py-9",
          isFlashed
            ? "border-gold ring-4 ring-gold/30 shadow-[0_0_0_1px_#F5B91B,0_14px_34px_-8px_rgb(245_185_27/0.28)]"
            : "border-line",
        )}
      >
        {isFlashed && (
          <div className="pointer-events-none absolute -top-3 right-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-gold-line bg-gold px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink shadow-sm animate-fade-in">
            Cited source · Page {page.pageNumber}
          </div>
        )}

        {/* Academic Running Header */}
        <header className="mb-5 flex items-center justify-between border-b border-line-subtle pb-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-medium tracking-wider text-fg-2">
              {page.runningHeader}
            </span>
            {page.pageNumber === 1 && (
              <span className="hidden rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-fg-2 sm:inline">
                {DEMO_DOCUMENT_META.semester}
              </span>
            )}
          </div>
          <span className="font-mono text-xs font-medium tabular text-fg-2">
            {page.pageNumber} / {DEMO_DOCUMENT_META.totalPages}
          </span>
        </header>

        {page.pageNumber === 1 && (
          <div className="mb-5 rounded-lg border border-line-subtle bg-canvas/70 px-4 py-3">
            <p className="eyebrow">Stanford / FST Graduate Seminar Notes</p>
            <p className="mt-0.5 text-[15px] font-semibold text-fg">{DEMO_DOCUMENT_META.title}</p>
            <p className="text-xs text-fg-2">{DEMO_DOCUMENT_META.authors}</p>
          </div>
        )}

        {/* Section Heading */}
        <h2 className="text-[1.25em] leading-[1.35] font-semibold tracking-[-0.015em] text-fg">
          {highlightSearchText(page.heading, searchQuery)}
        </h2>

        {/* Lead paragraph */}
        <p className="mt-3 leading-[1.7] text-fg">
          {highlightSearchText(page.lead, searchQuery)}
        </p>

        {/* Equation block if present */}
        {page.equation && (
          <div className="my-4 rounded-lg border border-line bg-canvas px-4 py-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-medium text-fg-2">Key Mathematical Relation</span>
              <span className="font-mono text-[11px] text-fg-3">{page.equation.label}</span>
            </div>
            <div className="overflow-x-auto py-1 text-center font-mono text-[0.92em] font-medium text-fg">
              {highlightSearchText(page.equation.formula, searchQuery)}
            </div>
            <p className="mt-1.5 text-center text-[11.5px] text-fg-2">{page.equation.caption}</p>
          </div>
        )}

        {/* Body paragraphs — render highlighted callout inline if a saved highlight matches */}
        <div className="mt-3.5 space-y-3.5">
          {page.paragraphs.map((para, idx) => {
            const matchedHl = pageHighlights.find(
              (hl) => para.includes(hl.text.slice(0, 42)) || hl.text.includes(para.slice(0, 42)),
            );
            if (matchedHl) {
              return (
                <div
                  key={idx}
                  className="rounded-lg border border-gold-line bg-gold-tint p-4"
                >
                  <p className="leading-[1.7] text-fg">
                    {highlightSearchText(para, searchQuery)}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-gold-line/60 pt-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-gold-ink">
                      <Highlighter className="size-3 text-champagne" aria-hidden />
                      Highlighted · Page {page.pageNumber}, {page.sectionCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAskHighlight(matchedHl)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-gold px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:bg-[#ffc933]"
                    >
                      <Sparkles className="size-3.5" aria-hidden />
                      Explain passage
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <p key={idx} className="leading-[1.7] text-fg">
                {highlightSearchText(para, searchQuery)}
              </p>
            );
          })}
        </div>

        {/* Theorem / Definition Box */}
        {page.theorem && (
          <div className="my-4 rounded-lg border-l-3 border-l-ink border border-line bg-surface-2/55 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-fg">
                {page.theorem.tag}
              </span>
              <span className="text-fg-3">·</span>
              <span className="text-[13px] font-semibold text-fg">{page.theorem.title}</span>
            </div>
            <p className="mt-1 text-[0.93em] leading-[1.6] text-fg-2">
              {highlightSearchText(page.theorem.statement, searchQuery)}
            </p>
          </div>
        )}

        {/* SVG Figure if present */}
        {page.figure && (
          <figure className="my-4 rounded-lg border border-line bg-surface p-3.5">
            <DemoFigureGraphic kind={page.figure.id} />
            <figcaption className="mt-2 text-xs leading-4.5 text-fg-2">
              <span className="font-mono font-semibold text-fg">{page.figure.label}.</span>{" "}
              {page.figure.caption}
            </figcaption>
          </figure>
        )}

        {/* Key Takeaway Footer */}
        <footer className="mt-5 rounded-lg border border-line-subtle bg-canvas px-4 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-3">
            Lecture Takeaway
          </p>
          <p className="mt-0.5 text-[0.92em] leading-[1.55] text-fg-2">
            {highlightSearchText(page.keyTakeaway, searchQuery)}
          </p>
        </footer>

        {/* Any additional custom highlights on this page that didn't match full paragraph */}
        {pageHighlights
          .filter(
            (hl) =>
              !page.paragraphs.some(
                (para) => para.includes(hl.text.slice(0, 42)) || hl.text.includes(para.slice(0, 42)),
              ),
          )
          .map((hl) => (
            <div
              key={hl.id}
              className="mt-3 flex items-center justify-between gap-3 rounded-md border border-gold-line bg-gold-tint/85 px-3 py-1.5 text-xs"
            >
              <span className="truncate text-fg">“{hl.text}”</span>
              <button
                type="button"
                onClick={() => onAskHighlight(hl)}
                className="inline-flex shrink-0 items-center gap-1 rounded bg-gold px-2 py-0.5 text-[11px] font-semibold text-ink hover:bg-[#ffc933]"
              >
                <Sparkles className="size-3" />
                Explain
              </button>
            </div>
          ))}
      </article>
    </div>
  );
}
