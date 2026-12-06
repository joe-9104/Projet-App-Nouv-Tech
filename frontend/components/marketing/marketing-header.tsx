"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "#how-it-works", id: "how-it-works", label: "How it works" },
  { href: "#intelligence", id: "intelligence", label: "Document Intelligence" },
  { href: "#learner-model", id: "learner-model", label: "Learner Model" },
  { href: "#platform", id: "platform", label: "Preview" },
] as const;

export function MarketingHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState<string>("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const elements = NAV_LINKS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0, 0.2, 0.5] },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full bg-canvas/85 backdrop-blur-md transition-[border-color,box-shadow] duration-200",
        scrolled ? "border-b border-line shadow-xs" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            aria-label="Athenia home"
            className="inline-flex min-h-10 items-center rounded-md py-1 pr-1 transition-opacity hover:opacity-85"
          >
            <Wordmark size="md" tone="dark" />
          </Link>

          <nav aria-label="Primary sections" className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((item) => {
              const active = activeId === item.id;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition-colors",
                    active ? "text-fg" : "text-fg-2 hover:bg-surface-2/70 hover:text-fg",
                  )}
                >
                  {active && <span aria-hidden className="size-1.5 rounded-full bg-gold" />}
                  {item.label}
                </a>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          <Button variant="ghost" size="md" asChild className="text-[13px]">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button variant="gold" size="md" asChild className="text-[13px] font-semibold">
            <Link href="/register">
              Start learning
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        </div>

        {/* Mobile menu trigger + drawer */}
        <div className="flex items-center gap-2 md:hidden">
          <Button variant="gold" size="sm" asChild className="h-10 px-3.5 text-[13px] font-semibold">
            <Link href="/register">Start learning</Link>
          </Button>

          <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                aria-label="Open navigation menu"
                className="inline-flex size-10 items-center justify-center rounded-md border border-line bg-surface text-fg shadow-xs transition-colors hover:bg-surface-2"
              >
                <Menu className="size-4" aria-hidden />
              </button>
            </DialogTrigger>

            <DialogContent
              side="left"
              title="Athenia navigation"
              description="Navigate Athenia platform sections and account access"
              className="flex flex-col justify-between border-r border-line bg-canvas p-5 shadow-lg"
            >
              <div>
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <Link
                    href="/"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-10 items-center"
                  >
                    <Wordmark size="md" tone="dark" />
                  </Link>
                  <DialogClose asChild>
                    <button
                      type="button"
                      aria-label="Close navigation menu"
                      className="inline-flex size-10 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </DialogClose>
                </div>

                <nav aria-label="Mobile sections" className="mt-5 flex flex-col gap-1">
                  <p className="eyebrow mb-2 px-2.5">Platform</p>
                  {NAV_LINKS.map((item, idx) => {
                    const active = activeId === item.id;
                    return (
                      <a
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex min-h-11 items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                          active ? "bg-gold-tint text-fg" : "text-fg-2 hover:bg-surface hover:text-fg",
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="font-mono text-[11px] text-fg-3">0{idx + 1}</span>
                          <span>{item.label}</span>
                        </span>
                        {active && <span aria-hidden className="size-1.5 rounded-full bg-gold" />}
                      </a>
                    );
                  })}
                </nav>
              </div>

              <div className="border-t border-line pt-4">
                <div className="flex flex-col gap-2.5">
                  <Button variant="secondary" size="lg" asChild className="w-full justify-center">
                    <Link href="/login" onClick={() => setMobileOpen(false)}>
                      Sign in
                    </Link>
                  </Button>
                  <Button variant="gold" size="lg" asChild className="w-full justify-center font-semibold">
                    <Link href="/register" onClick={() => setMobileOpen(false)}>
                      Start learning
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}
