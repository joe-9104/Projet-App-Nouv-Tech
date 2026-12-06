import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  error: { cls: "border-[#f0d3cf] bg-danger-bg text-danger-ink", Icon: AlertCircle },
  warning: { cls: "border-[#f1dfb6] bg-warning-bg text-warning-ink", Icon: TriangleAlert },
  info: { cls: "border-[#d5deef] bg-info-bg text-info-ink", Icon: Info },
  success: { cls: "border-[#cfe6de] bg-success-bg text-success", Icon: CheckCircle2 },
} as const;

export function Alert({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: keyof typeof TONES;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const { cls, Icon } = TONES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex gap-3 rounded-lg border px-3.5 py-3 text-[13px] leading-5", cls, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cn(title && "mt-0.5 opacity-90")}>{children}</div>}
      </div>
    </div>
  );
}
