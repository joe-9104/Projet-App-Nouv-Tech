import Link from "next/link";
import { Wordmark } from "@/components/brand";

const PLATFORM_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#intelligence", label: "Document Intelligence" },
  { href: "#learner-model", label: "Learner Model" },
  { href: "#platform", label: "Interactive Preview" },
] as const;

const ACCOUNT_LINKS = [
  { href: "/register", label: "Start learning" },
  { href: "/login", label: "Sign in" },
  { href: "/forgot-password", label: "Reset password" },
] as const;

export function MarketingFooter() {
  return (
    <footer className="border-t border-line bg-canvas">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-14 sm:px-8 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-6 lg:col-span-7">
            <Link href="/" className="inline-flex min-h-10 items-center rounded-md">
              <Wordmark size="md" tone="dark" />
            </Link>
            <p className="mt-3 max-w-md text-[13px] leading-6 text-fg-2">
              An academic intelligence platform built for university coursework — combining page-cited document
              study with an explicit, evidence-based learner model.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-medium text-fg-2">
              <span aria-hidden className="size-1.5 rounded-full bg-gold" />
              <span>Your knowledge. Your pace. Your intelligence.</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:gap-12 md:col-span-6 lg:col-span-5">
            <div>
              <h2 className="eyebrow mb-3 text-fg-3">Platform</h2>
              <ul className="space-y-1.5">
                {PLATFORM_LINKS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="inline-flex min-h-9 items-center text-[13px] text-fg-2 transition-colors hover:text-fg"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="eyebrow mb-3 text-fg-3">Workspace</h2>
              <ul className="space-y-1.5">
                {ACCOUNT_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-9 items-center text-[13px] text-fg-2 transition-colors hover:text-fg"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs text-fg-3 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Athenia. All rights reserved.</p>
          <p className="font-mono text-[11px] text-fg-3">
            Grounded citations · Epistemic mastery · Adaptive planning
          </p>
        </div>
      </div>
    </footer>
  );
}
