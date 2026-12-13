import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion";

const STEPS = [
  {
    num: "01",
    phase: "Ingestion",
    title: "Import course PDFs",
    description:
      "Upload lecture slides, textbook chapters, and problem sets into dedicated university course workspaces.",
    artifactLabel: "Input",
    artifactValue: "Lecture_08_Backprop.pdf · 28 pp",
  },
  {
    num: "02",
    phase: "Indexing",
    title: "Structure, equations & figures indexed",
    description:
      "Athenia parses section hierarchies, symbolic math notation, and figure captions while preserving exact page coordinates.",
    artifactLabel: "Parsed",
    artifactValue: "14 sections · 19 equations · Fig 3.4",
  },
  {
    num: "03",
    phase: "Study",
    title: "Study with page-cited AI tutor",
    description:
      "Highlight any passage to explain, simplify, summarize, or quiz yourself — every answer cites the exact chapter and page.",
    artifactLabel: "Provenance",
    artifactValue: "Cited → Chapter 3 · Page 12",
  },
  {
    num: "04",
    phase: "Calibration",
    title: "Calibrate mastery & adaptive plan",
    description:
      "Quiz responses update your 4-state epistemic profile, separating demonstrated accuracy from observation confidence.",
    artifactLabel: "Output",
    artifactValue: "Mastery + Confidence → Next 15m task",
  },
] as const;

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="scroll-mt-20 border-b border-line bg-canvas py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8">
        <Reveal>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow mb-2 text-gold-ink">01 · Workflow Architecture</p>
              <h2 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.028em] text-fg sm:text-[36px]">
                From dense lecture PDFs to calibrated understanding.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-fg-2">
              Every study session follows a closed evidentiary loop: grounded in your professor’s
              actual material, measured at the concept level.
            </p>
          </div>
        </Reveal>

        {/* 4-Step Architectural Progression connected by continuous hairline rules */}
        <div className="mt-12">
          <div className="relative border-y border-line bg-surface/60">
            {/* Progressive golden top rail drawn via GSAP ScrollTrigger */}
            <div
              data-gsap-draw-x
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left bg-gradient-to-r from-gold/80 via-gold to-gold/30"
            />
            <ol
              data-gsap-stagger
              className="grid grid-cols-1 divide-y divide-line md:grid-cols-2 md:divide-y-0 lg:grid-cols-4 lg:divide-x"
            >
              {STEPS.map((step, index) => (
                <li
                  key={step.num}
                  data-gsap-item
                  className="group relative flex flex-col justify-between p-6 transition-[background-color,box-shadow] duration-200 hover:bg-surface sm:p-7"
                >
                  {/* Top Stepper Rail */}
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-fg">
                        <span
                          aria-hidden
                          className="size-2 rounded-full bg-gold transition-transform duration-200 group-hover:scale-125"
                        />
                        {step.num}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="eyebrow text-[10px]">{step.phase}</span>
                        {index < STEPS.length - 1 && (
                          <ArrowRight
                            className="hidden size-3.5 text-fg-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-gold-ink lg:inline-block"
                            aria-hidden
                          />
                        )}
                      </div>
                    </div>

                    {/* Hairline Rule under numeral */}
                    <div className="my-4 h-px w-full bg-line" aria-hidden />

                    <h3 className="text-[16px] font-semibold leading-6 tracking-[-0.015em] text-fg">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-6 text-fg-2">{step.description}</p>
                  </div>

                  {/* Micro-spec footer */}
                  <div className="mt-6 flex items-center justify-between gap-2 rounded-md border border-line-subtle bg-canvas px-3 py-2 font-mono text-[11px] transition-colors duration-200 group-hover:border-gold-line/70">
                    <span className="text-fg-3">{step.artifactLabel}</span>
                    <span className="truncate font-medium text-fg">{step.artifactValue}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
