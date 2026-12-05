"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BellOff,
  Check,
  CheckCheck,
  Circle,
  FilterX,
  Inbox,
  ListChecks,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/states";
import { PageHeader, Surface } from "@/components/ui/surface";
import { TabList, Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { LearnerModeSwitch, PreviewBanner } from "@/components/preview";
import {
  CHRONOLOGICAL_GROUP_LABEL,
  getChronologicalGroup,
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_CATEGORY_ORDER,
  type ChronologicalGroupKey,
  type NotificationFilterTab,
} from "./notification-meta";
import { useNotifications } from "@/features/notifications/use-notifications";
import type { NotificationCategory, NotificationDto } from "@/types/notifications";
import { cn, formatDate, timeAgo } from "@/lib/utils";

const GROUP_ORDER: ChronologicalGroupKey[] = ["today", "yesterday", "earlier"];

export function NotificationsCenter() {
  const { notifications, unreadCount, isZeroHistory, toggleRead, markRead, markAllRead } =
    useNotifications();

  const [tab, setTab] = useState<NotificationFilterTab>("all");
  const [categoryFilter, setCategoryFilter] = useState<NotificationCategory | "all">("all");

  const counts = useMemo(() => {
    let rewards = 0;
    let study = 0;
    const byCategory: Partial<Record<NotificationCategory, number>> = {};

    for (const item of notifications) {
      const meta = NOTIFICATION_CATEGORY_META[item.category];
      if (meta.group === "rewards") rewards += 1;
      else study += 1;
      byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
    }

    return {
      all: notifications.length,
      unread: unreadCount,
      rewards,
      study,
      byCategory,
    };
  }, [notifications, unreadCount]);

  const filtered = useMemo(() => {
    return notifications.filter((item) => {
      if (tab === "unread" && item.read) return false;
      if (tab === "rewards" && NOTIFICATION_CATEGORY_META[item.category].group !== "rewards") {
        return false;
      }
      if (tab === "study" && NOTIFICATION_CATEGORY_META[item.category].group !== "study") {
        return false;
      }
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [notifications, tab, categoryFilter]);

  const grouped = useMemo(() => {
    const nowMs = Date.now();
    const buckets: Record<ChronologicalGroupKey, NotificationDto[]> = {
      today: [],
      yesterday: [],
      earlier: [],
    };
    for (const item of filtered) {
      const key = getChronologicalGroup(item.createdAt, nowMs);
      buckets[key].push(item);
    }
    return GROUP_ORDER.map((key) => ({
      key,
      label: CHRONOLOGICAL_GROUP_LABEL[key],
      items: buckets[key],
    })).filter((g) => g.items.length > 0);
  }, [filtered]);

  const hasActiveFilter = tab !== "all" || categoryFilter !== "all";

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        eyebrow="Activity & Rewards"
        title="Notifications"
        description="Stay on top of graded QCMs, spaced-repetition reminders, priority study recommendations, and gamification milestones."
        actions={
          <>
            <LearnerModeSwitch />
            <Button
              variant="secondary"
              size="sm"
              onClick={markAllRead}
              disabled={unreadCount === 0}
            >
              <CheckCheck className="size-4" aria-hidden />
              Mark all read
              {unreadCount > 0 && (
                <span className="ml-0.5 rounded-full bg-gold-tint px-1.5 font-mono text-[11px] font-semibold text-gold-ink tabular">
                  {unreadCount}
                </span>
              )}
            </Button>
          </>
        }
      />

      <PreviewBanner feature="notifications" />

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 border-b border-line pb-3 sm:flex-row sm:items-end sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(next) => setTab(next as NotificationFilterTab)}
          className="min-w-0"
        >
          <TabList
            aria-label="Filter notifications by group"
            value={tab}
            variant="underline"
            className="border-b-0"
            items={[
              { value: "all", label: "All", count: counts.all },
              { value: "unread", label: "Unread", count: counts.unread },
              { value: "rewards", label: "Rewards", count: counts.rewards },
              { value: "study", label: "Study activity", count: counts.study },
            ]}
          />
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-52">
            <Select
              value={categoryFilter}
              onValueChange={(v) => setCategoryFilter(v as NotificationCategory | "all")}
            >
              <SelectTrigger aria-label="Filter by notification category" className="h-9 text-[13px]">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories ({counts.all})</SelectItem>
                {NOTIFICATION_CATEGORY_ORDER.map((cat) => {
                  const meta = NOTIFICATION_CATEGORY_META[cat];
                  const catCount = counts.byCategory[cat] ?? 0;
                  return (
                    <SelectItem key={cat} value={cat}>
                      {meta.label} ({catCount})
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          {hasActiveFilter && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setTab("all");
                setCategoryFilter("all");
              }}
            >
              <FilterX className="size-3.5" aria-hidden />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Content / Empty States */}
      {isZeroHistory ? (
        <Surface>
          <EmptyState
            icon={BellOff}
            title="No notifications yet"
            description="You're viewing the honest zero-history state for a new student. Complete a diagnostic quiz or review a lecture to start receiving study alerts, mastery updates, and rewards."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button asChild variant="gold" size="sm">
                  <Link href="/quizzes">
                    <ListChecks className="size-4" aria-hidden />
                    Start a diagnostic quiz
                  </Link>
                </Button>
                <Button asChild variant="secondary" size="sm">
                  <Link href="/documents">Browse documents</Link>
                </Button>
              </div>
            }
          />
        </Surface>
      ) : grouped.length === 0 ? (
        <Surface>
          {tab === "unread" && unreadCount === 0 ? (
            <EmptyState
              icon={Inbox}
              title="You're all caught up"
              description="Every notification in your feed has been marked as read."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setTab("all");
                    setCategoryFilter("all");
                  }}
                >
                  Show all notifications
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={FilterX}
              title="No notifications match your filters"
              description="Try switching tabs or selecting a different category to view more updates."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setTab("all");
                    setCategoryFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}
        </Surface>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.key} aria-label={`${group.label} notifications`} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="eyebrow">{group.label}</h2>
                <span className="font-mono text-[11px] text-fg-3 tabular">
                  {group.items.length} {group.items.length === 1 ? "item" : "items"}
                </span>
              </div>

              <Surface className="divide-y divide-line overflow-hidden">
                {group.items.map((item) => {
                  const meta = NOTIFICATION_CATEGORY_META[item.category];
                  const Icon = meta.icon;
                  const destination = item.href ?? "/dashboard";

                  return (
                    <article
                      key={item.id}
                      className={cn(
                        "flex flex-col gap-3 px-4 py-4 transition-colors sm:flex-row sm:items-start sm:gap-4 sm:px-5",
                        !item.read ? "bg-gold-tint/35 hover:bg-gold-tint/50" : "bg-surface hover:bg-canvas/55",
                      )}
                    >
                      {/* Icon + Unread dot */}
                      <div className="flex items-start gap-3 sm:contents">
                        <div className="relative shrink-0">
                          <span
                            className={cn(
                              "flex size-9 items-center justify-center rounded-lg border",
                              meta.iconSurfaceClass,
                            )}
                            aria-hidden
                          >
                            <Icon className="size-4" />
                          </span>
                          {!item.read && (
                            <span
                              title="Unread"
                              className="absolute -left-1 -top-1 size-2.5 rounded-full bg-gold ring-2 ring-surface"
                            />
                          )}
                        </div>

                        {/* Body */}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              className={cn(
                                "text-sm leading-5 text-fg",
                                !item.read ? "font-semibold" : "font-medium",
                              )}
                            >
                              {item.title}
                            </h3>
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            {item.meta && (
                              <span className="rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11px] font-medium text-fg-2 tabular">
                                {item.meta}
                              </span>
                            )}
                          </div>

                          <p className="mt-1 text-[13px] leading-5 text-fg-2">{item.description}</p>

                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-fg-3">
                            <Tooltip content={formatDate(item.createdAt)}>
                              <time dateTime={item.createdAt} className="font-mono text-[11px] tabular">
                                {timeAgo(item.createdAt)}
                              </time>
                            </Tooltip>
                            <span aria-hidden>·</span>
                            <span className="text-[11px]">
                              {item.read ? "Read" : "Unread"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Row Actions */}
                      <div className="flex shrink-0 items-center justify-end gap-1.5 pl-12 sm:pl-0 sm:pt-0.5">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => toggleRead(item.id)}
                          aria-label={
                            item.read
                              ? `Mark "${item.title}" as unread`
                              : `Mark "${item.title}" as read`
                          }
                          className="text-fg-2 hover:text-fg"
                        >
                          {item.read ? (
                            <>
                              <Circle className="size-3" aria-hidden />
                              Mark unread
                            </>
                          ) : (
                            <>
                              <Check className="size-3.5 text-gold-ink" aria-hidden />
                              Mark read
                            </>
                          )}
                        </Button>

                        <Button
                          asChild
                          variant="secondary"
                          size="xs"
                          onClick={() => markRead(item.id)}
                        >
                          <Link
                            href={destination}
                            aria-label={`Open ${item.title}`}
                          >
                            Open
                            <ArrowUpRight className="size-3.5" aria-hidden />
                          </Link>
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </Surface>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
