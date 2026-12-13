"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Coordinates GSAP ScrollTrigger storytelling across homepage sections while
 * preserving native scrolling and full `prefers-reduced-motion` accessibility.
 * Never hides elements when reduced motion is active, and never hijacks scroll.
 */
export function HomepageScrollOrchestrator({ children }: { children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        // 1. Staggered groups (How It Works steps, capability rows, epistemic states, telemetry readouts)
        gsap.utils.toArray<HTMLElement>("[data-gsap-stagger]").forEach((group) => {
          const items = group.querySelectorAll<HTMLElement>("[data-gsap-item]");
          if (items.length === 0) return;

          gsap.fromTo(
            items,
            { opacity: 0, y: 18 },
            {
              opacity: 1,
              y: 0,
              duration: 0.52,
              stagger: 0.08,
              ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: group,
                start: "top 84%",
                once: true,
              },
            },
          );
        });

        // 2. Golden horizontal rules / progress rails drawing left-to-right
        gsap.utils.toArray<HTMLElement>("[data-gsap-draw-x]").forEach((line) => {
          gsap.fromTo(
            line,
            { scaleX: 0 },
            {
              scaleX: 1,
              duration: 0.85,
              ease: "power2.out",
              scrollTrigger: {
                trigger: line,
                start: "top 86%",
                once: true,
              },
            },
          );
        });

        // 3. SVG connector paths drawing progressively (Grounded AI Story & Learning Intelligence flow)
        gsap.utils.toArray<SVGPathElement | SVGLineElement>("[data-gsap-svg-draw]").forEach((path) => {
          const len = typeof path.getTotalLength === "function" ? path.getTotalLength() : 120;
          gsap.fromTo(
            path,
            { strokeDasharray: len, strokeDashoffset: len },
            {
              strokeDashoffset: 0,
              duration: 0.9,
              ease: "power2.out",
              scrollTrigger: {
                trigger: path,
                start: "top 85%",
                once: true,
              },
            },
          );
        });

        // 4. Epistemic / mastery progress bars animating smoothly from 0% to their target width
        gsap.utils.toArray<HTMLElement>("[data-gsap-bar]").forEach((bar) => {
          const targetWidth = bar.dataset.gsapBar;
          if (!targetWidth) return;
          gsap.fromTo(
            bar,
            { width: "0%" },
            {
              width: `${targetWidth}%`,
              duration: 0.78,
              ease: "power3.out",
              scrollTrigger: {
                trigger: bar,
                start: "top 88%",
                once: true,
              },
            },
          );
        });
      }, root);

      return () => ctx.revert();
    });

    // Subtle desktop-only parallax on concentric arcs in Final CTA
    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-gsap-parallax]").forEach((el) => {
          gsap.to(el, {
            y: -26,
            ease: "none",
            scrollTrigger: {
              trigger: el.parentElement ?? el,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.9,
            },
          });
        });
      }, root);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return <div ref={containerRef}>{children}</div>;
}
