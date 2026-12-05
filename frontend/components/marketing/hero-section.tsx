import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { Enter } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { HeroWorkspace } from "./hero-workspace";

const PILLARS = [
  { label: "Grounded PDF Citations", detail: "Section, figure & page provenance" },
  { label: "4-State Epistemic Model", detail: "Unknown (< 3 obs) ≠ 0% mastery" },
  { label: "Orthogonal Confidence", detail: "Evidence tracked apart from accuracy" },
] as const;

export function HeroSection() {
  return (
    <section className="relative overflow-x-clip border-b border-line pb-16 pt-10 sm:pb-24 sm:pt-16">
      {/* Restrained architectural top radial warmth */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_50%_at_50%_0%,rgb(245_185_27/0.09),transparent_75%)]"
      />

      <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-8">
        {/* Centered Editorial Header */}
        <div className="mx-auto max-w-3xl text-center">
          <Enter y={8}>
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 shadow-xs">
              <span aria-hidden className="size-2 rounded-full bg-gold" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-fg-2">
                Academic Intelligence Platform
              </span>
            </div>
          </Enter>

          <Enter delay={0.05} y={10}>
            <h1 className="mt-6 text-[38px] font-semibold leading-[1.06] tracking-[-0.035em] text-fg sm:text-[54px] lg:text-[64px]">
              Your knowledge. Your pace.{" "}
              <span className="relative inline-block">
                Your intelligence.
                <span
                  aria-hidden
                  className="mt-1 block h-[3px] w-full rounded-full bg-gold/85"
                />
              </span>
            </h1>
          </Enter>

          <Enter delay={0.1} y={10}>
            <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-7 text-fg-2 sm:text-[17px] sm:leading-[28px]">
              An intelligent learning companion that transforms your university courses into
              personalized learning experiences.
            </p>
          </Enter>

          <Enter delay={0.15} y={10}>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Button variant="gold" size="xl" asChild className="font-semibold">
                <Link href="/register">
                  Start learning
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
              <Button variant="secondary" size="xl" asChild>
                <a href="#platform">
                  <Compass className="size-4 text-fg-2" aria-hidden />
                  Explore the platform
                </a>
              </Button>
            </div>
          </Enter>

          {/* Truthful Architectural Pillars (zero fake user counts or logos) */}
          <Enter delay={0.2} y={8}>
            <dl className="mx-auto mt-9 grid max-w-2xl grid-cols-1 gap-3 border-t border-line/80 pt-6 text-left sm:grid-cols-3 sm:gap-6">
              {PILLARS.map((item) => (
                <div key={item.label} className="border-l-2 border-gold/70 pl-3">
                  <dt className="text-xs font-semibold text-fg">{item.label}</dt>
                  <dd className="mt-0.5 text-xs text-fg-2">{item.detail}</dd>
                </div>
              ))}
            </dl>
          </Enter>
        </div>

        {/* Signature Multi-Layered Hero Product Composition */}
        <Enter delay={0.22} y={16} className="mt-12 sm:mt-14">
          <HeroWorkspace />
        </Enter>
      </div>
    </section>
  );
}
