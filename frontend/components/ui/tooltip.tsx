"use client";

import type { ComponentProps, ReactNode } from "react";
import { Tooltip as T } from "radix-ui";
import { cn } from "@/lib/utils";

export function TooltipProvider({ children }: { children: ReactNode }) {
  return <T.Provider delayDuration={250} skipDelayDuration={200}>{children}</T.Provider>;
}

export function Tooltip({
  content,
  children,
  side = "top",
  className,
  ...props
}: { content: ReactNode; children: ReactNode; side?: "top" | "right" | "bottom" | "left"; className?: string } & Omit<
  ComponentProps<typeof T.Root>,
  "children"
>) {
  return (
    <T.Root {...props}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={6}
          className={cn(
            "z-[60] max-w-60 rounded-md bg-ink px-2 py-1 text-xs font-medium text-white shadow-md data-[state=delayed-open]:animate-fade-in data-[state=instant-open]:animate-fade-in",
            className,
          )}
        >
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
