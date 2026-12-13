"use client";

import { Music2, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useMusic } from "@/components/music/MusicProvider";
import type { SoundscapeId } from "@/lib/music/music-types";
import { cn } from "@/lib/utils";

const QUICK_SOUNDS: { id: SoundscapeId; label: string }[] = [
  { id: "deep-focus", label: "Deep Focus" },
  { id: "soft-rain", label: "Rain" },
  { id: "lofi-chill", label: "Lo-Fi" },
  { id: "brown-noise", label: "Brown Noise" },
  { id: "night-library", label: "Library" },
];

export function FocusMusicControls() {
  const {
    isPlaying,
    activeTitle,
    activeSoundscape,
    source,
    muted,
    togglePlay,
    toggleMute,
    selectSoundscape,
    openPanel,
  } = useMusic();

  return (
    <div
      className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-surface/95 px-4 py-2.5 shadow-xs"
      data-testid="focus-music-controls"
    >
      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? "Pause study music" : "Play study music"}
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-white shadow-xs transition-colors hover:bg-graphite"
      >
        {isPlaying ? (
          <Pause className="size-4 fill-current" />
        ) : (
          <Play className="ml-0.5 size-4 fill-current" />
        )}
      </button>

      <div className="hidden min-w-0 max-w-[140px] sm:block">
        <p className="truncate text-[13px] font-semibold text-fg">{activeTitle}</p>
        <p className="text-[11px] text-fg-3">
          {isPlaying ? "Playing" : "Study audio"}
        </p>
      </div>

      <div className="hidden items-center gap-1.5 md:flex">
        {QUICK_SOUNDS.map((s) => {
          const active = source === "ambient" && activeSoundscape.id === s.id && isPlaying;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => selectSoundscape(s.id, true)}
              className={cn(
                "rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors",
                active
                  ? "border-gold-line bg-gold-tint text-gold-ink"
                  : "border-line bg-canvas/70 text-fg-2 hover:text-fg",
              )}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? "Unmute music" : "Mute music"}
        className="flex size-8 items-center justify-center rounded-lg text-fg-2 transition-colors hover:bg-canvas hover:text-fg"
      >
        {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </button>

      <button
        type="button"
        onClick={openPanel}
        title="Open full Study Music panel & YouTube links"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-[11.5px] font-medium text-fg-2 transition-colors hover:border-gold-line hover:text-fg"
      >
        <Music2 className="size-3.5 text-gold-ink" />
        <span>More</span>
      </button>
    </div>
  );
}
