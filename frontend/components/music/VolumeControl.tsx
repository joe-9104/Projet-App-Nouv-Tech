"use client";

import { Volume1, Volume2, VolumeX } from "lucide-react";
import { useMusic } from "@/components/music/MusicProvider";

export function VolumeControl() {
  const { volume, muted, setVolume, toggleMute } = useMusic();
  const effectiveVolume = muted ? 0 : volume;

  const Icon =
    muted || effectiveVolume === 0
      ? VolumeX
      : effectiveVolume < 50
        ? Volume1
        : Volume2;

  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={toggleMute}
        data-testid="music-mute-button"
        aria-label={muted ? "Unmute music" : "Mute music"}
        aria-pressed={muted}
        className="flex size-7 shrink-0 items-center justify-center rounded-md text-fg-2 transition-colors hover:bg-canvas hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
      >
        <Icon className="size-4" />
      </button>

      <div className="relative flex flex-1 items-center">
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={effectiveVolume}
          onChange={(e) => setVolume(Number(e.target.value))}
          data-testid="music-volume-slider"
          aria-label="Music volume"
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-[#c99722] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
        />
      </div>

      <span className="w-8 text-right font-mono text-[11px] tabular-nums text-fg-3">
        {effectiveVolume}%
      </span>
    </div>
  );
}
