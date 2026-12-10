"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, PanelLeftClose, PanelLeftOpen, ChevronsUpDown } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Wordmark, LogoMark } from "@/components/brand";
import { Tooltip } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ACCOUNT_ITEMS, getNavigationForUser, isActive, type NavItem } from "@/config/navigation";
import { displayName, isAdminUser, useAuth } from "@/features/auth/auth-provider";
import { cn, initials } from "@/lib/utils";

function NavLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = isActive(pathname, item);
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      data-tour={item.tourId}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-9 items-center gap-3 rounded-md px-2.5 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-gold/70",
        active ? "bg-side-active text-white" : "text-side-muted hover:bg-side-hover hover:text-side-text",
        collapsed && "justify-center px-0",
      )}
    >
      {active && (
        <motion.span
          layoutId="sidebar-active-bar"
          className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gold"
          transition={{ type: "spring", stiffness: 520, damping: 38 }}
        />
      )}
      <Icon className={cn("size-[17px] shrink-0 transition-colors", active ? "text-gold" : "text-side-muted group-hover:text-side-text")} strokeWidth={1.8} />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );
  return collapsed ? (
    <Tooltip content={item.label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

export function SidebarContent({
  collapsed = false,
  onToggle,
  onNavigate,
}: {
  collapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
}) {
  const { user, status, logout } = useAuth();
  const router = useRouter();
  const name = displayName(user);
  const isAdmin = isAdminUser(user);
  const navGroups = status === "authenticated" ? getNavigationForUser(user) : [];

  async function signOut() {
    try {
      await logout();
      toast.success("Signed out");
    } catch {
      toast.error("Couldn't reach the server, signed out locally.");
    }
    router.replace("/login");
  }

  return (
    <div className="flex h-full flex-col bg-ink text-side-text">
      <div className={cn("flex h-14 shrink-0 items-center justify-between border-b border-graphite px-4", collapsed && "justify-center px-0")}>
        <Link href={isAdmin ? "/admin" : "/dashboard"} onClick={onNavigate} className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-gold/70" aria-label="Athenia home">
          {collapsed ? <LogoMark tone="light" className="size-7" /> : <Wordmark tone="light" />}
        </Link>
        {!collapsed && isAdmin && (
          <span className="rounded bg-gold/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold">
            Admin
          </span>
        )}
      </div>

      <nav aria-label="Primary" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-side-muted/70">{group.label}</p>}
            {collapsed && <div className="mx-auto mb-2 h-px w-5 bg-graphite" />}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-3 border-t border-graphite p-3">
        {onToggle && (
          <button
            onClick={onToggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex h-8 w-full items-center gap-3 rounded-md px-2.5 text-xs text-side-muted outline-none transition-colors hover:bg-side-hover hover:text-side-text focus-visible:ring-2 focus-visible:ring-gold/70",
              collapsed && "justify-center px-0",
            )}
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            {!collapsed && "Collapse"}
          </button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={cn(
                "flex w-full items-center gap-3 rounded-lg p-2 text-left outline-none transition-colors hover:bg-side-hover focus-visible:ring-2 focus-visible:ring-gold/70",
                collapsed && "justify-center p-1",
              )}
              aria-label="Account menu"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gold text-[12px] font-semibold text-ink ring-2 ring-graphite">
                {initials(name || "?")}
              </span>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-white">{name || "Account"}</span>
                    <span className="block truncate text-[11px] text-side-muted">{user?.email}</span>
                  </span>
                  <ChevronsUpDown className="size-3.5 shrink-0 text-side-muted" />
                </>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side={collapsed ? "right" : "top"} align={collapsed ? "end" : "center"} className="w-56">
            <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {ACCOUNT_ITEMS.map((item) => (
              <DropdownMenuItem key={item.href} onSelect={() => { router.push(item.href); onNavigate?.(); }}>
                <item.icon />
                {item.label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={signOut}>
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
