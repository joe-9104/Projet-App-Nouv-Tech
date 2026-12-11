"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";

export interface CompanionMessageProps {
  message: string | null;
  visible: boolean;
  onDismiss: () => void;
  onOpenPanel: () => void;
}

export function CompanionMessage({
  message,
  visible,
  onDismiss,
  onOpenPanel,
}: CompanionMessageProps) {
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence>
      {visible && message && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="mb-2.5 w-64 rounded-xl border border-line bg-surface p-3 pr-8 text-left shadow-lg"
        >
          <button
            type="button"
            onClick={onOpenPanel}
            className="block w-full text-left text-xs leading-5 text-fg outline-none"
          >
            {message}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss companion message"
            className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <X className="size-3" aria-hidden />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
