"use client";

import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Sparkles, X } from "lucide-react";
import { CompanionCharacter } from "@/components/companion/CompanionCharacter";
import { CompanionMessage } from "@/components/companion/CompanionMessage";
import { CompanionPanel } from "@/components/companion/CompanionPanel";
import { useCompanion } from "@/components/companion/CompanionProvider";
import { cn } from "@/lib/utils";

export function FloatingCompanion() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const {
    emotion,
    message,
    bubbleVisible,
    panelOpen,
    hasIndicator,
    reactionNonce,
    level,
    prefs,
    openPanel,
    closePanel,
    dismissBubble,
    minimizeWidget,
    reopenWidget,
    updatePrefs,
    toggleRest,
  } = useCompanion();

  // Focus Mode renders its own dedicated, calmer integrated FocusCompanion dock
  if (pathname === "/focus") {
    return null;
  }

  // If user closed or disabled the floating widget, show a tiny discreet reopen chip (elevated above toasts)
  if (!prefs.enabled || prefs.minimized) {
    return (
      <div className="fixed bottom-20 right-4 z-40 sm:bottom-24 sm:right-6">
        <button
          type="button"
          onClick={reopenWidget}
          aria-label="Reopen Athena companion"
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/95 px-3.5 py-2 text-xs font-medium text-fg-2 shadow-md backdrop-blur-sm transition-all hover:border-gold-line hover:bg-gold-tint/50 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <Sparkles className="size-3.5 text-gold-ink" aria-hidden />
          <span>Athena</span>
        </button>
      </div>
    );
  }

  const isSmall = prefs.size === "sm";

  return (
    <div
      data-companion-widget="true"
      className="fixed bottom-20 right-4 z-40 flex flex-col items-end sm:bottom-24 sm:right-6"
    >
      {/* Expandable Compact Panel */}
      <AnimatePresence>
        {panelOpen && (
          <CompanionPanel
            emotion={emotion}
            message={message}
            reactionNonce={reactionNonce}
            prefs={prefs}
            onUpdatePrefs={updatePrefs}
            onToggleRest={toggleRest}
            onClose={closePanel}
          />
        )}
      </AnimatePresence>

      {/* Brief Non-Intrusive Reaction Bubble (hidden while panel is open) */}
      {!panelOpen && prefs.messagesEnabled && (
        <CompanionMessage
          message={message}
          visible={bubbleVisible}
          onDismiss={dismissBubble}
          onOpenPanel={openPanel}
        />
      )}

      {/* Floating Owl Trigger + Clear Close (X) Control */}
      <div className="group relative flex items-center">
        <button
          type="button"
          onClick={minimizeWidget}
          aria-label="Close Athena companion"
          title="Hide companion"
          className="absolute -left-2 -top-2 z-10 flex size-5 items-center justify-center rounded-full border border-line bg-surface text-fg-3 opacity-85 shadow-xs transition-all hover:border-danger/40 hover:bg-danger-bg hover:text-danger-ink focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:opacity-0 sm:group-hover:opacity-100"
        >
          <X className="size-3" aria-hidden />
        </button>

        <motion.button
          type="button"
          onClick={() => (panelOpen ? closePanel() : openPanel())}
          aria-expanded={panelOpen}
          aria-label="Open Athena learning companion"
          whileHover={prefersReduced || !prefs.animationsEnabled ? undefined : { scale: 1.05 }}
          whileTap={prefersReduced || !prefs.animationsEnabled ? undefined : { scale: 0.96 }}
          className={cn(
            "relative flex items-center justify-center rounded-full border-2 bg-surface shadow-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
            panelOpen
              ? "border-gold ring-4 ring-gold/20"
              : "border-gold-line/70 hover:border-gold",
            isSmall ? "size-[68px]" : "size-[84px]",
          )}
        >
          <CompanionCharacter
            emotion={emotion}
            level={level}
            size={isSmall ? "xs" : "sm"}
            animated={prefs.animationsEnabled}
            reactionNonce={reactionNonce}
          />

          {hasIndicator && !panelOpen && (
            <span
              aria-hidden
              className="absolute right-0.5 top-0.5 flex size-3 items-center justify-center"
            >
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-gold opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full border border-white bg-gold" />
            </span>
          )}
        </motion.button>
      </div>
    </div>
  );
}
