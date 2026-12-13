"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Button } from "@/components/ui/button";
import { HeroWorkspace } from "./hero-workspace";

gsap.registerPlugin(ScrollTrigger);

const PILLARS = [
  { label: "Grounded PDF Citations", detail: "Section, figure & page provenance" },
  { label: "4-State Epistemic Model", detail: "Unknown (< 3 obs) ≠ 0% mastery" },
  { label: "Orthogonal Confidence", detail: "Evidence tracked apart from accuracy" },
] as const;

export function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

        tl.fromTo(
          "[data-hero-badge]",
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.4 },
        )
          .fromTo(
            "[data-hero-title]",
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.52 },
            "-=0.26",
          )
          .fromTo(
            "[data-hero-underline]",
            { scaleX: 0 },
            { scaleX: 1, duration: 0.58, ease: "power2.out" },
            "-=0.28",
          )
          .fromTo(
            "[data-hero-subtitle]",
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.42 },
            "-=0.38",
          )
          .fromTo(
            "[data-hero-cta]",
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.4, stagger: 0.07 },
            "-=0.28",
          )
          .fromTo(
            "[data-hero-pillar]",
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.4, stagger: 0.07 },
            "-=0.24",
          )
          .fromTo(
            "[data-hero-workspace]",
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.62 },
            "-=0.28",
          );
      }, root);

      return () => ctx.revert();
    });

    // Subtle desktop-only parallax depth on the floating intelligence cards
    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        gsap.to("[data-hero-float-cards]", {
          y: -14,
          ease: "none",
          scrollTrigger: {
            trigger: "[data-hero-workspace]",
            start: "top 70%",
            end: "bottom top",
            scrub: 0.8,
          },
        });
      }, root);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-x-clip border-b border-line pb-16 pt-10 sm:pb-24 sm:pt-16"
    >
      {/* Restrained architectural top radial warmth */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_50%_at_50%_0%,rgb(245_185_27/0.09),transparent_75%)]"
      />

      <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-8">
        {/* Centered Editorial Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div data-hero-badge>
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 shadow-xs">
              <span aria-hidden className="size-2 rounded-full bg-gold" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-fg-2">
                Academic Intelligence Platform
              </span>
            </div>
          </div>

          <h1
            data-hero-title
            className="mt-6 text-[38px] font-semibold leading-[1.06] tracking-[-0.035em] text-fg sm:text-[54px] lg:text-[64px]"
          >
            Your knowledge. Your pace.{" "}
            <span className="relative inline-block">
              Your intelligence.
              <span
                data-hero-underline
                aria-hidden
                className="mt-1 block h-[3px] w-full origin-left rounded-full bg-gold/85"
              />
            </span>
          </h1>

          <p
            data-hero-subtitle
            className="mx-auto mt-5 max-w-2xl text-[15px] leading-7 text-fg-2 sm:text-[17px] sm:leading-[28px]"
          >
            An intelligent learning companion that transforms your university courses into
            personalized learning experiences.
          </p>

          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <div data-hero-cta>
              <Button
                variant="gold"
                size="xl"
                asChild
                className="group w-full font-semibold transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-[1px] hover:shadow-[0_10px_24px_-8px_rgb(245_185_27/0.55)] active:translate-y-0 sm:w-auto"
              >
                <Link href="/register">
                  Start learning
                  <ArrowRight
                    className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
              </Button>
            </div>
            <div data-hero-cta>
              <Button
                variant="secondary"
                size="xl"
                asChild
                className="w-full transition-[transform,border-color,background-color] duration-200 hover:-translate-y-[1px] active:translate-y-0 sm:w-auto"
              >
                <a href="#platform">
                  <Compass className="size-4 text-fg-2" aria-hidden />
                  Explore the platform
                </a>
              </Button>
            </div>
          </div>

          {/* Truthful Architectural Pillars */}
          <dl className="mx-auto mt-9 grid max-w-2xl grid-cols-1 gap-3 border-t border-line/80 pt-6 text-left sm:grid-cols-3 sm:gap-6">
            {PILLARS.map((item) => (
              <div
                key={item.label}
                data-hero-pillar
                className="border-l-2 border-gold/70 pl-3"
              >
                <dt className="text-xs font-semibold text-fg">{item.label}</dt>
                <dd className="mt-0.5 text-xs text-fg-2">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Signature Multi-Layered Hero Product Composition */}
        <div data-hero-workspace className="mt-12 sm:mt-14">
          <HeroWorkspace />
        </div>
      </div>
    </section>
  );
}
