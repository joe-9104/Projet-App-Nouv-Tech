"use client";

import { useId, type ReactNode } from "react";
import { Tabs as T } from "radix-ui";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * Segmented tabs with a sliding indicator (shared-layout animation).
 * Usage: <TabList value={v} items={[{value,label}]} /> inside <Tabs value onValueChange>.
 */
export const Tabs = T.Root;
export const TabsContent = T.Content;

export function TabList({
  value,
  items,
  className,
  variant = "underline",
  "aria-label": ariaLabel,
}: {
  value: string;
  items: { value: string; label: ReactNode; count?: number }[];
  className?: string;
  variant?: "underline" | "pill";
  "aria-label"?: string;
}) {
  const id = useId();
  return (
    <T.List
      aria-label={ariaLabel}
      className={cn(
        "no-scrollbar flex items-center gap-1 overflow-x-auto",
        variant === "underline" ? "border-b border-line" : "w-fit rounded-lg bg-surface-2 p-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <T.Trigger
            key={item.value}
            value={item.value}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/60",
              variant === "underline" ? "h-10 px-3" : "h-8 rounded-md px-3",
              active ? "text-fg" : "text-fg-2 hover:text-fg",
            )}
          >
            {active && variant === "pill" && (
              <motion.span
                layoutId={`tab-pill-${id}`}
                className="absolute inset-0 rounded-md bg-surface shadow-sm"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative">{item.label}</span>
            {typeof item.count === "number" && (
              <span className="relative rounded-full bg-surface-2 px-1.5 text-[11px] tabular text-fg-2">{item.count}</span>
            )}
            {active && variant === "underline" && (
              <motion.span
                layoutId={`tab-underline-${id}`}
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-gold"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
          </T.Trigger>
        );
      })}
    </T.List>
  );
}
