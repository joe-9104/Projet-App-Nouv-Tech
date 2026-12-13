"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Wordmark } from "@/components/brand";
import { AuthKnowledgeVisual } from "./auth-visual";

const EASE = [0.25, 1, 0.5, 1] as const;

export function AuthShell({
  children,
  title,
  subtitle,
  footer,
  headerVisual,
  visualVariant = "login",
}: {
  children: ReactNode;
  title: string;
  subtitle?: ReactNode;
  footer?: ReactNode;
  headerVisual?: ReactNode;
  visualVariant?: "login" | "register";
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)]">
      {/* Left Brand Panel */}
      <aside className="relative hidden overflow-hidden bg-ink text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="hairline-grid absolute inset-0 opacity-[0.28] [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_72%)] [background-image:linear-gradient(to_right,rgb(255_255_255/0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.05)_1px,transparent_1px)]" />

        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="relative"
        >
          <Link href="/" className="inline-flex w-fit rounded-md" aria-label="Athenia home">
            <Wordmark tone="light" size="lg" />
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.06, ease: EASE }}
          className="relative mx-auto flex w-full max-w-[560px] flex-col items-start text-left"
        >
          <AuthKnowledgeVisual variant={visualVariant} />

          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, delay: 0.14, ease: EASE }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/[0.08] px-3.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-gold"
          >
            <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
            Source: your course · Page 12
          </motion.div>

          <motion.blockquote
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.22, ease: EASE }}
            className="text-balance text-[34px] font-semibold leading-[1.15] tracking-[-0.03em] text-white xl:text-[40px]"
          >
            Every answer, traced back to <span className="text-gold">the page</span> it came from.
          </motion.blockquote>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.3, ease: EASE }}
            className="mt-5 max-w-[460px] text-[16px] leading-[1.65] text-white/70 xl:text-[17px]"
          >
            Athenia turns your lecture PDFs into a calm academic workspace that cites its sources and learns where you need to focus next.
          </motion.p>
        </motion.div>

        <p className="relative text-xs text-white/40">© {new Date().getFullYear()} Athenia</p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex min-h-dvh flex-col overflow-y-auto bg-canvas px-5 py-8 sm:px-10 lg:py-12">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.24, ease: EASE }}
          className="mb-8 lg:hidden"
        >
          <Link href="/" aria-label="Athenia home">
            <Wordmark />
          </Link>
        </motion.div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-2">
          {headerVisual && <div className="mb-5">{headerVisual}</div>}

          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.04, ease: EASE }}
            className={headerVisual ? "text-center sm:text-left" : undefined}
          >
            <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.03em] text-fg">{title}</h1>
            {subtitle && <p className="mt-2 text-sm leading-6 text-fg-2">{subtitle}</p>}
          </motion.div>

          <div className="mt-7">{children}</div>

          {footer && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.26, delay: 0.22, ease: EASE }}
              className="mt-8 text-center text-[13px] text-fg-2"
            >
              {footer}
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
