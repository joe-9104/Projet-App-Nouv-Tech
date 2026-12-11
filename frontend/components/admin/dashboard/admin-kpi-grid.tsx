"use client";

import Link from "next/link";
import { AlertCircle, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/states";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

export interface AdminKpiItem {
  id: string;
  title: string;
  value: number | null;
  subtitle: string;
  href: string;
  cta: string;
  icon: LucideIcon;
  isLoading: boolean;
  isError: boolean;
  highlightTone?: "default" | "warning" | "danger" | "success";
  indicatorLabel?: string;
}

export function AdminKpiGrid({ items }: { items: AdminKpiItem[] }) {
  return (
    <section aria-label="Key Performance Indicators">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;

          if (item.isLoading) {
            return (
              <Surface key={item.id} className="p-5">
                <div className="flex items-start justify-between">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="size-9 rounded-lg" />
                </div>
                <Skeleton className="mt-4 h-8 w-16" />
                <Skeleton className="mt-2 h-3 w-32" />
              </Surface>
            );
          }

          return (
            <Link
              key={item.id}
              href={item.href}
              className="group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <Surface
                className={cn(
                  "flex h-full flex-col justify-between p-5 transition-[border-color,box-shadow,transform] duration-150 group-hover:-translate-y-0.5 group-hover:shadow-sm",
                  item.highlightTone === "warning" && !item.isError
                    ? "border-gold-line bg-gold-tint/20 group-hover:border-gold"
                    : item.highlightTone === "danger" && !item.isError
                      ? "border-danger/30 group-hover:border-danger/50"
                      : "group-hover:border-gold-line",
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-fg-2">{item.title}</p>
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
                        item.highlightTone === "warning"
                          ? "border-gold-line bg-gold-tint text-gold-ink"
                          : item.highlightTone === "danger"
                            ? "border-danger/25 bg-danger-bg text-danger-ink"
                            : "border-line bg-canvas text-fg-2 group-hover:border-gold-line group-hover:bg-gold-tint group-hover:text-ink",
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                  </div>

                  {item.isError ? (
                    <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-danger-ink">
                      <AlertCircle className="size-4 shrink-0" aria-hidden />
                      <span>Unavailable</span>
                    </div>
                  ) : (
                    <div className="mt-3 flex items-baseline gap-2">
                      <p className="font-mono text-[28px] font-semibold leading-none tracking-tight tabular text-fg">
                        {item.value !== null ? item.value.toLocaleString() : "—"}
                      </p>
                      {item.indicatorLabel && (
                        <Badge
                          tone={
                            item.highlightTone === "warning"
                              ? "warning"
                              : item.highlightTone === "danger"
                                ? "danger"
                                : "neutral"
                          }
                          className="text-[10px]"
                        >
                          {item.indicatorLabel}
                        </Badge>
                      )}
                    </div>
                  )}

                  <p className="mt-2 line-clamp-2 text-[11.5px] leading-4 text-fg-3">
                    {item.isError ? "Failed to fetch metric from backend" : item.subtitle}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-line-subtle pt-2.5 text-[11.5px] font-medium text-fg-2 group-hover:text-fg">
                  <span>{item.cta}</span>
                  <ArrowUpRight
                    className="size-3.5 text-fg-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg"
                    aria-hidden
                  />
                </div>
              </Surface>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
