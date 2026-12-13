import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LogoMark } from "@/components/brand";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";

export function FinalCtaSection() {
  return (
    <section className="relative overflow-hidden bg-ink py-20 text-white sm:py-28">
      {/* Subtle Concentric Academic Arc SVG Motif with desktop scroll parallax */}
      <div
        data-gsap-parallax
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2"
      >
        <svg
          viewBox="0 0 1200 420"
          fill="none"
          className="mx-auto h-[460px] w-[1200px] max-w-none opacity-30"
        >
          <circle cx="600" cy="420" r="220" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="1" />
          <circle
            cx="600"
            cy="420"
            r="340"
            stroke="#F5B91B"
            strokeOpacity="0.28"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <circle cx="600" cy="420" r="470" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="1" />
          <circle cx="600" cy="420" r="610" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" />
          {/* Meridian tick + golden apex node */}
          <line x1="600" y1="20" x2="600" y2="110" stroke="#FFFFFF" strokeOpacity="0.14" />
          <circle cx="600" cy="80" r="4" fill="#F5B91B" />
        </svg>
      </div>

      <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-8">
        <Reveal className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/12 bg-white/5 px-3 py-1.5">
            <LogoMark tone="light" className="size-5" />
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-side-text">
              Begin Your Semester Workspace
            </span>
          </div>

          <h2 className="mt-6 text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-white sm:text-[44px]">
            Turn every lecture PDF into calibrated mastery.
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-7 text-side-muted">
            Upload your course readings, study with verifiable page-level citations, and track
            what you genuinely know — at your own pace.
          </p>

          <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Button
              variant="gold"
              size="xl"
              asChild
              className="group font-semibold transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-[1px] hover:shadow-[0_10px_26px_-8px_rgb(245_185_27/0.55)] active:translate-y-0"
            >
              <Link href="/register">
                Start learning
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </Button>
            <Button
              variant="dark"
              size="xl"
              asChild
              className="transition-[transform,border-color,background-color] duration-200 hover:-translate-y-[1px] active:translate-y-0"
            >
              <Link href="/login">Sign in to your workspace</Link>
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
