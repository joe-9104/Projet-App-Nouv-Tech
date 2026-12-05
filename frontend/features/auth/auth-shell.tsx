import type { ReactNode } from "react";
import Link from "next/link";
import { Wordmark } from "@/components/brand";

/** Abstract academic motif: concentric arcs + citation ticks + the golden signal dot. */
function AcademicMotif() {
  return (
    <svg viewBox="0 0 520 520" className="absolute -bottom-24 -right-24 w-[620px] max-w-none text-white" fill="none" aria-hidden>
      <g stroke="currentColor" strokeOpacity="0.09">
        {[60, 110, 160, 210, 260].map((r) => (
          <circle key={r} cx="260" cy="260" r={r} />
        ))}
        <path d="M260 0v520M0 260h520" strokeOpacity="0.06" />
      </g>
      <g stroke="#F5B91B" strokeOpacity="0.55" strokeWidth="1.5">
        <path d="M260 50a210 210 0 0 1 181 105" />
        <path d="M260 100a160 160 0 0 1 125 60" strokeOpacity="0.3" />
      </g>
      <circle cx="441" cy="155" r="6" fill="#F5B91B" />
      <circle cx="441" cy="155" r="14" stroke="#F5B91B" strokeOpacity="0.35" />
    </svg>
  );
}

export function AuthShell({ children, title, subtitle, footer }: { children: ReactNode; title: string; subtitle?: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-ink text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="hairline-grid absolute inset-0 opacity-[0.35] [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)] [background-image:linear-gradient(to_right,rgb(255_255_255/0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.05)_1px,transparent_1px)]" />
        <AcademicMotif />
        <Link href="/" className="relative w-fit rounded-md" aria-label="Athenia home">
          <Wordmark tone="light" size="lg" />
        </Link>
        <div className="relative max-w-md">
          <p className="mb-5 font-mono text-xs uppercase tracking-[0.2em] text-gold">Source: your course · Page 12</p>
          <blockquote className="text-[34px] font-semibold leading-[1.15] tracking-[-0.03em]">
            Every answer, traced back to <span className="text-gold">the page</span> it came from.
          </blockquote>
          <p className="mt-5 max-w-sm text-[15px] leading-6 text-white/60">
            Athenia turns your lecture PDFs into a study workspace that cites its sources and learns where you need to focus next.
          </p>
        </div>
        <p className="relative text-xs text-white/40">© {new Date().getFullYear()} Athenia</p>
      </aside>

      <main className="flex flex-col bg-canvas px-5 py-8 sm:px-10">
        <div className="mb-8 lg:hidden">
          <Link href="/" aria-label="Athenia home">
            <Wordmark />
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-4">
          <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.03em]">{title}</h1>
          {subtitle && <p className="mt-2 text-sm leading-6 text-fg-2">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-[13px] text-fg-2">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
