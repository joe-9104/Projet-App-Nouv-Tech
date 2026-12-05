"use client";

import { AlignLeft, Feather, Highlighter, Lightbulb, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import type { QuickActionKind, TextSelectionPayload } from "@/features/ai/workspace-types";
import { clamp } from "@/lib/utils";

interface SelectionToolbarProps {
  selection: TextSelectionPayload;
  containerWidth: number;
  onAction: (kind: QuickActionKind, payload: TextSelectionPayload) => void;
  onHighlight: (payload: TextSelectionPayload) => void;
}

export function SelectionToolbar({
  selection,
  containerWidth,
  onAction,
  onHighlight,
}: SelectionToolbarProps) {
  const toolbarWidth = 392;
  const placeBelow = selection.rect.top < 54;
  const top = placeBelow
    ? selection.rect.top + selection.rect.height + 10
    : Math.max(8, selection.rect.top - 46);

  const centerLeft = selection.rect.left + selection.rect.width / 2;
  const maxLeft = Math.max(12, containerWidth - toolbarWidth - 12);
  const left = clamp(centerLeft - toolbarWidth / 2, 12, maxLeft);

  return (
    <motion.div
      role="toolbar"
      aria-label="Selected passage study actions"
      initial={{ opacity: 0, y: placeBelow ? -4 : 4, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.16, ease: [0.25, 1, 0.5, 1] }}
      style={{ top, left }}
      onMouseDown={(e) => {
        // Prevent clearing the browser text selection before the click fires
        e.preventDefault();
        e.stopPropagation();
      }}
      className="pointer-events-auto absolute z-30 flex items-center gap-0.5 rounded-lg border border-white/12 bg-ink p-1 text-white shadow-pop"
    >
      <button
        type="button"
        onClick={() => onAction("explain", selection)}
        className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-white transition-colors hover:bg-white/12"
      >
        <Lightbulb className="size-3.5 text-gold" aria-hidden />
        Explain
      </button>
      <button
        type="button"
        onClick={() => onAction("summarize", selection)}
        className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-side-text transition-colors hover:bg-white/12 hover:text-white"
      >
        <AlignLeft className="size-3.5 text-side-muted" aria-hidden />
        Summarize
      </button>
      <button
        type="button"
        onClick={() => onAction("simplify", selection)}
        className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-side-text transition-colors hover:bg-white/12 hover:text-white"
      >
        <Feather className="size-3.5 text-side-muted" aria-hidden />
        Simplify
      </button>

      <span className="mx-0.5 h-4 w-px bg-white/15" aria-hidden />

      <button
        type="button"
        onClick={() => onHighlight(selection)}
        className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-side-text transition-colors hover:bg-white/12 hover:text-white"
      >
        <Highlighter className="size-3.5 text-gold" aria-hidden />
        Highlight
      </button>

      <button
        type="button"
        onClick={() => onAction("ask", selection)}
        className="ml-0.5 inline-flex h-7 items-center gap-1.5 rounded-md bg-gold px-2.5 text-xs font-semibold text-ink transition-colors hover:bg-[#ffc933]"
      >
        <Sparkles className="size-3.5" aria-hidden />
        Ask Athenia
      </button>
    </motion.div>
  );
}
