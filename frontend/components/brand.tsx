import { cn } from "@/lib/utils";

/** Athenia mark: an "A" whose crossbar is the golden signal dot. */
export function LogoMark({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} role="img" aria-label="Athenia">
      <rect width="32" height="32" rx="8" fill={tone === "dark" ? "#111214" : "#ffffff"} />
      <path
        d="M9.5 23.5 16 8.5l6.5 15"
        fill="none"
        stroke={tone === "dark" ? "#ffffff" : "#111214"}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="19" r="2.3" fill="#F5B91B" />
    </svg>
  );
}

export function Wordmark({ className, tone = "dark", size = "md" }: { className?: string; tone?: "dark" | "light"; size?: "sm" | "md" | "lg" }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark tone={tone} className={size === "lg" ? "size-9" : size === "sm" ? "size-6" : "size-7"} />
      <span
        className={cn(
          "font-semibold uppercase tracking-[0.2em]",
          size === "lg" ? "text-base" : size === "sm" ? "text-[11px]" : "text-[13px]",
          tone === "dark" ? "text-fg" : "text-white",
        )}
      >
        Athenia
      </span>
    </span>
  );
}
