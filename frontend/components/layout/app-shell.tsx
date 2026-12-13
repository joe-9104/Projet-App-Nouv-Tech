"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, Search } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/surface";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarContent } from "./sidebar";
import { CommandPalette } from "./command-palette";
import { NotificationsMenu } from "./notifications-menu";
import { GuidedTourButton } from "@/components/guided-tour/GuidedTourButton";
import { GuidedTourProvider } from "@/components/guided-tour/GuidedTourProvider";
import { CompanionProvider } from "@/components/companion/CompanionProvider";
import { MusicProvider } from "@/components/music/MusicProvider";
import { MusicButton } from "@/components/music/MusicButton";
import { PAGE_TITLES } from "@/config/navigation";
import { LogoMark } from "@/components/brand";
import { displayName, useAuth } from "@/features/auth/auth-provider";
import { initials } from "@/lib/utils";

const STORAGE_KEY = "athenia.sidebar.collapsed";

function useBreadcrumb(pathname: string) {
  const root = "/" + (pathname.split("/")[1] ?? "");
  const section = PAGE_TITLES[root] ?? "Athenia";
  const deeper = pathname.split("/").filter(Boolean).length > 1;
  return { root, section, deeper };
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const userName = displayName(user);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { root, section, deeper } = useBreadcrumb(pathname);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setMobileOpen(false), [pathname]);

  function toggle() {
    setCollapsed((c) => {
      localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      return !c;
    });
  }

  const isFocusRoom = pathname === "/focus";

  return (
    <TooltipProvider>
      <GuidedTourProvider>
      <CompanionProvider>
      <MusicProvider>
      {isFocusRoom ? (
        <div className="min-h-dvh w-full bg-canvas">{children}</div>
      ) : (
      <div className="flex h-dvh overflow-hidden bg-canvas">
        <a
          href="#main"
          className="sr-only z-[70] rounded-md bg-ink px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to content
        </a>

        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 68 : 248 }}
          transition={{ type: "spring", stiffness: 420, damping: 38 }}
          className="hidden shrink-0 overflow-hidden lg:block"
          aria-label="Sidebar"
        >
          <SidebarContent collapsed={collapsed} onToggle={toggle} />
        </motion.aside>

        <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
          <DialogContent title="Navigation" side="left" hideClose>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </DialogContent>
        </Dialog>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-6">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu />
            </Button>
            <LogoMark className="size-6 lg:hidden" />
            <MusicButton />
            <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-2 text-[13px] sm:flex">
              <span className="text-fg-3">Athenia</span>
              <span className="text-fg-3">/</span>
              {deeper ? (
                <Link href={root} className="text-fg-2 transition-colors hover:text-fg">
                  {section}
                </Link>
              ) : (
                <span className="font-medium text-fg">{section}</span>
              )}
            </nav>
            <div className="flex-1" />
            <button
              onClick={() => setPaletteOpen(true)}
              className="group hidden h-9 w-64 items-center gap-2.5 rounded-md border border-line bg-surface px-3 text-[13px] text-fg-3 shadow-xs transition-colors hover:border-[#d2d2ce] md:flex"
              aria-label="Open search"
            >
              <Search className="size-4" />
              <span className="flex-1 text-left">Search courses, PDFs…</span>
              <Kbd>⌘K</Kbd>
            </button>
            <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={() => setPaletteOpen(true)} aria-label="Search">
              <Search />
            </Button>
            <GuidedTourButton />
            <NotificationsMenu />
            <Link
              href="/profile"
              aria-label={`${userName || "Account"} profile`}
              className="flex size-8 shrink-0 items-center justify-center rounded-md bg-ink text-xs font-semibold text-gold transition-colors hover:bg-graphite"
            >
              {initials(userName || "?")}
            </Link>
          </header>
          <main id="main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
            {children}
          </main>
        </div>
      </div>
      )}
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      </MusicProvider>
      </CompanionProvider>
      </GuidedTourProvider>
    </TooltipProvider>
  );
}
