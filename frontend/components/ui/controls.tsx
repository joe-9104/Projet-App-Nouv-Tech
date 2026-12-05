"use client";

import type { ComponentProps } from "react";
import { Switch as S, Checkbox as C, Select as Sel, Progress as P } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: ComponentProps<typeof S.Root>) {
  return (
    <S.Root
      className={cn(
        "peer relative inline-flex h-[22px] w-10 shrink-0 items-center rounded-full border border-transparent bg-[#d4d4d0] transition-colors duration-150 disabled:opacity-50 data-[state=checked]:bg-ink",
        className,
      )}
      {...props}
    >
      <S.Thumb className="block size-[18px] translate-x-[2px] rounded-full bg-white shadow-sm transition-transform duration-150 data-[state=checked]:translate-x-[20px] data-[state=checked]:bg-gold" />
    </S.Root>
  );
}

export function Checkbox({ className, ...props }: ComponentProps<typeof C.Root>) {
  return (
    <C.Root
      className={cn(
        "flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border border-[#cfcfca] bg-surface transition-colors hover:border-champagne data-[state=checked]:border-ink data-[state=checked]:bg-ink disabled:opacity-50 aria-[invalid=true]:border-danger",
        className,
      )}
      {...props}
    >
      <C.Indicator>
        <Check className="size-3 text-gold" strokeWidth={3} />
      </C.Indicator>
    </C.Root>
  );
}

export const Select = Sel.Root;
export const SelectValue = Sel.Value;

export function SelectTrigger({ className, children, ...props }: ComponentProps<typeof Sel.Trigger>) {
  return (
    <Sel.Trigger
      className={cn(
        "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-line bg-surface px-3 text-left text-sm text-fg shadow-xs outline-none transition-[border-color,box-shadow] hover:border-[#d2d2ce] focus-visible:border-champagne focus-visible:ring-4 focus-visible:ring-gold/20 disabled:cursor-not-allowed disabled:bg-surface-2 data-[placeholder]:text-fg-3",
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      <Sel.Icon>
        <ChevronDown className="size-4 text-fg-3" />
      </Sel.Icon>
    </Sel.Trigger>
  );
}

export function SelectContent({ className, children, ...props }: ComponentProps<typeof Sel.Content>) {
  return (
    <Sel.Portal>
      <Sel.Content
        position="popper"
        sideOffset={6}
        className={cn(
          "z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-line bg-surface p-1 shadow-pop data-[state=open]:animate-pop-in",
          className,
        )}
        {...props}
      >
        <Sel.Viewport>{children}</Sel.Viewport>
      </Sel.Content>
    </Sel.Portal>
  );
}

export function SelectItem({ className, children, ...props }: ComponentProps<typeof Sel.Item>) {
  return (
    <Sel.Item
      className={cn(
        "relative flex cursor-pointer select-none items-center rounded-md py-2 pl-2.5 pr-8 text-[13px] outline-none data-[highlighted]:bg-surface-2 data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <Sel.ItemText>{children}</Sel.ItemText>
      <Sel.ItemIndicator className="absolute right-2.5">
        <Check className="size-3.5 text-gold-ink" strokeWidth={2.5} />
      </Sel.ItemIndicator>
    </Sel.Item>
  );
}

export function Progress({
  value,
  className,
  barClassName,
  label,
}: {
  value: number;
  className?: string;
  barClassName?: string;
  label: string;
}) {
  const v = Math.min(100, Math.max(0, value));
  return (
    <P.Root aria-label={label} value={v} className={cn("relative h-1.5 w-full overflow-hidden rounded-full bg-surface-2", className)}>
      <P.Indicator
        className={cn("h-full rounded-full bg-gold transition-[width] duration-500 ease-out", barClassName)}
        style={{ width: `${v}%` }}
      />
    </P.Root>
  );
}
