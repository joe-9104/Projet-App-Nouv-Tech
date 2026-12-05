"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, FileText, Search, Upload } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/surface";
import { ALL_NAV } from "@/config/navigation";
import { useDocuments } from "@/features/documents/use-documents";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface Entry {
  id: string;
  group: "Pages" | "Actions" | "Documents";
  label: string;
  hint?: string;
  icon: LucideIcon;
  href: string;
}

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const docs = useDocuments();

  const entries = useMemo<Entry[]>(() => {
    const pages: Entry[] = ALL_NAV.map((n) => ({ id: n.href, group: "Pages", label: n.label, icon: n.icon, href: n.href }));
    const actions: Entry[] = [{ id: "upload", group: "Actions", label: "Upload a PDF", icon: Upload, href: "/documents?upload=1" }];
    const documents: Entry[] = (docs.data?.results ?? []).map((d) => ({
      id: d.id,
      group: "Documents",
      label: d.original_filename,
      hint: "Open in workspace",
      icon: FileText,
      href: `/workspace/${d.id}`,
    }));
    const q = query.trim().toLowerCase();
    return [...actions, ...pages, ...documents].filter((e) => !q || e.label.toLowerCase().includes(q));
  }, [docs.data, query]);

  useEffect(() => setCursor(0), [query, open]);
  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  function go(entry: Entry) {
    onOpenChange(false);
    router.push(entry.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, entries.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter" && entries[cursor]) {
      e.preventDefault();
      go(entries[cursor]);
    }
  }

  let lastGroup = "";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Search Athenia"
        description="Jump to a page or open one of your documents"
        hideClose
        className="top-[18%] max-w-xl overflow-hidden p-0 [--ty:0px]"
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 text-fg-3" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages and documents…"
            aria-label="Search"
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-fg-3"
          />
          <Kbd>esc</Kbd>
        </div>
        <div ref={listRef} role="listbox" className="max-h-80 overflow-y-auto p-2">
          {entries.length === 0 && <p className="px-3 py-8 text-center text-[13px] text-fg-2">No results for “{query}”.</p>}
          {entries.map((e, i) => {
            const header = e.group !== lastGroup ? e.group : null;
            lastGroup = e.group;
            return (
              <div key={`${e.group}-${e.id}`}>
                {header && <p className="eyebrow px-3 pb-1 pt-2">{header}</p>}
                <button
                  role="option"
                  aria-selected={i === cursor}
                  data-index={i}
                  onMouseMove={() => setCursor(i)}
                  onClick={() => go(e)}
                  className={cn("flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[13px] transition-colors", i === cursor ? "bg-gold-tint" : "")}
                >
                  <e.icon className="size-4 shrink-0 text-fg-2" strokeWidth={1.8} />
                  <span className="min-w-0 flex-1 truncate">{e.label}</span>
                  {e.hint && <span className="text-xs text-fg-3">{e.hint}</span>}
                  {i === cursor && <CornerDownLeft className="size-3.5 text-fg-3" />}
                </button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
