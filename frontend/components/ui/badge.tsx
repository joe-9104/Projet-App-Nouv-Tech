import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 [&_svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "border-line bg-surface-2 text-fg-2",
        gold: "border-gold-line bg-gold-tint text-gold-ink",
        success: "border-[#cfe6de] bg-success-bg text-success",
        warning: "border-[#f1dfb6] bg-warning-bg text-warning-ink",
        danger: "border-[#f0d3cf] bg-danger-bg text-danger-ink",
        info: "border-[#d5deef] bg-info-bg text-info-ink",
        dark: "border-transparent bg-ink text-white",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
