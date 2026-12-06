"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, BellOff, Check, CheckCheck, Circle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { PreviewBadge } from "@/components/preview";
import { NOTIFICATION_CATEGORY_META } from "@/components/notifications/notification-meta";
import { useNotifications } from "@/features/notifications/use-notifications";
import { cn, timeAgo } from "@/lib/utils";

const MAX_RECENT_IN_MENU = 6;

export function NotificationsMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount, isZeroHistory, markRead, toggleRead, markAllRead } =
    useNotifications();

  const recentItems = notifications.slice(0, MAX_RECENT_IN_MENU);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="secondary"
          size="icon-sm"
          className="relative"
          aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        >
          <Bell className="size-4 text-fg-2" />
          {unreadCount > 0 && (
            <span
              aria-hidden
              className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-gold px-1 font-mono text-[10px] font-semibold leading-none text-ink ring-2 ring-surface tabular"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-[360px] max-w-[calc(100vw-1.5rem)] overflow-hidden p-0 sm:w-[392px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-line-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-fg">Notifications</span>
            <PreviewBadge feature="notifications" />
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <CheckCheck className="size-3.5" aria-hidden />
              Mark all read
            </button>
          )}
        </div>

        {/* Feed */}
        {recentItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-9 text-center">
            <div className="mb-3 flex size-9 items-center justify-center rounded-lg border border-line bg-surface-2 text-fg-3">
              <BellOff className="size-4" aria-hidden />
            </div>
            <p className="text-[13px] font-semibold text-fg">No notifications yet</p>
            <p className="mt-1 max-w-[260px] text-xs leading-5 text-fg-2">
              {isZeroHistory
                ? "Zero-history mode is active. Complete a quiz or study session to start generating updates."
                : "You have no notifications right now."}
            </p>
          </div>
        ) : (
          <div className="max-h-[360px] divide-y divide-line-subtle overflow-y-auto">
            {recentItems.map((item) => {
              const meta = NOTIFICATION_CATEGORY_META[item.category];
              const Icon = meta.icon;
              return (
                <div
                  key={item.id}
                  className={cn(
                    "group relative flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-2/80",
                    !item.read && "bg-gold-tint/40",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      markRead(item.id);
                      setOpen(false);
                      router.push(item.href ?? "/notifications");
                    }}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/60 rounded-md"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border",
                        meta.iconSurfaceClass,
                      )}
                      aria-hidden
                    >
                      <Icon className="size-3.5" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[13px] font-semibold leading-5 text-fg">
                          {!item.read && (
                            <span
                              className="size-1.5 shrink-0 rounded-full bg-gold"
                              aria-label="Unread"
                            />
                          )}
                          <span className="line-clamp-1">{item.title}</span>
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-[18px] text-fg-2">
                        {item.description}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-fg-3">
                        <span className="font-medium text-fg-2">{meta.shortLabel}</span>
                        <span aria-hidden>·</span>
                        <span className="font-mono tabular">{timeAgo(item.createdAt)}</span>
                      </div>
                    </div>
                  </button>

                  <Tooltip content={item.read ? "Mark as unread" : "Mark as read"}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleRead(item.id);
                      }}
                      aria-label={
                        item.read
                          ? `Mark "${item.title}" as unread`
                          : `Mark "${item.title}" as read`
                      }
                      className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-surface hover:text-fg focus-visible:ring-2 focus-visible:ring-gold/60"
                    >
                      {item.read ? (
                        <Circle className="size-3.5" aria-hidden />
                      ) : (
                        <Check className="size-3.5 text-gold-ink" aria-hidden />
                      )}
                    </button>
                  </Tooltip>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-line-subtle bg-canvas/60 px-4 py-2.5">
          <span className="font-mono text-[11px] text-fg-3 tabular">
            {notifications.length > 0
              ? `${unreadCount} unread of ${notifications.length}`
              : "Inbox empty"}
          </span>
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-fg transition-colors hover:text-gold-ink"
          >
            View all notifications
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
