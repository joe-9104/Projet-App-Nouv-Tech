"use client";

import { Music2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useMusic } from "@/components/music/MusicProvider";
import { cn } from "@/lib/utils";

export function MusicButton() {
  const { isPlaying, isOpen, activeTitle, togglePanel } = useMusic();
  const reducedMotion = useReducedMotion();

  return (
    <button
      type="button"
      onClick={togglePanel}
      data-testid="music-player-trigger"
      aria-label={
        isPlaying
          ? `Study music playing: ${activeTitle}`
          : "Open study music player"
      }
      aria-expanded={isOpen}
      aria-controls="athenia-music-panel"
      title={
        isPlaying ? `Playing in background: ${activeTitle}` : "Study Music"
      }
      className={cn(
        "group relative inline-flex h-8 max-w-[180px] items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50",
        isOpen
          ? "border-gold-line bg-gold-soft text-fg shadow-xs"
          : isPlaying
            ? "border-gold-line/80 bg-surface text-fg shadow-xs hover:border-gold"
            : "border-line bg-surface text-fg-2 shadow-xs hover:border-[#d2d2ce] hover:text-fg",
      )}
    >
      <Music2
        className={cn(
          "size-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110",
          isPlaying || isOpen ? "text-[#9a7215]" : "text-fg-2 group-hover:text-fg",
        )}
      />

      <span className="hidden truncate text-[12px] tracking-tight sm:inline">
        {isPlaying ? activeTitle : "Music"}
      </span>

      {isPlaying && (
        <span
          className="flex h-3 shrink-0 items-end gap-[2px]"
          aria-hidden="true"
          data-testid="music-playing-indicator"
        >
          {[0, 1, 2].map((bar) => (
            <motion.span
              key={bar}
              className="w-[2px] rounded-full bg-[#c99722]"
              animate={
                reducedMotion
                  ? { height: 8 }
                  : { height: [4, 11, 6, 12, 4] }
              }
              transition={
                reducedMotion
                  ? undefined
                  : {
                      duration: 0.95,
                      repeat: Infinity,
                      delay: bar * 0.16,
                      ease: "easeInOut",
                    }
              }
            />
          ))}
        </span>
      )}
    </button>
  );
}
