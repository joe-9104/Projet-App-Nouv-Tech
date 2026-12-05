"use client";

import type { ComponentProps, ReactNode } from "react";
import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  hideClose,
  hideHeader,
  side,
  ...props
}: ComponentProps<typeof D.Content> & {
  title: string;
  description?: string;
  hideClose?: boolean;
  /** Visually hide Title & Description while keeping them accessible to screen readers. */
  hideHeader?: boolean;
  /** "left" renders as a mobile navigation sheet. */
  side?: "left";
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] data-[state=open]:animate-overlay-in data-[state=closed]:animate-overlay-out" />
      <D.Content
        className={cn(
          "fixed z-50 outline-none",
          side === "left"
            ? "inset-y-0 left-0 w-[280px] max-w-[85vw] data-[state=open]:animate-sheet-in data-[state=closed]:animate-sheet-out"
            : "left-1/2 top-1/2 w-[calc(100vw-2rem)] max-w-lg rounded-xl border border-line bg-surface p-6 shadow-lg [--tx:-50%] [--ty:-50%] data-[state=open]:animate-pop-in data-[state=closed]:animate-pop-out",
          className,
        )}
        {...props}
      >
        <D.Title className={side === "left" || hideHeader ? "sr-only" : "text-base font-semibold leading-6"}>{title}</D.Title>
        <D.Description
          className={description && side !== "left" && !hideHeader ? "mt-1 text-[13px] leading-5 text-fg-2" : "sr-only"}
        >
          {description ?? title}
        </D.Description>
        {children}
        {!hideClose && side !== "left" && (
          <D.Close
            className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
            aria-label="Close"
          >
            <X className="size-4" />
          </D.Close>
        )}
      </D.Content>
    </D.Portal>
  );
}

export function DialogFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}>{children}</div>;
}
