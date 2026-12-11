"use client";

import { Loader2, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useMusic } from "@/components/music/MusicProvider";

export function MusicControls() {
  const { isPlaying, isLoading, togglePlay, playPrevious, playNext } =
    useMusic();

  return (
    <div
      className="flex items-center gap-1.5"
      role="group"
      aria-label="Playback controls"
    >
      <button
        type="button"
        onClick={playPrevious}
        aria-label="Previous track"
        title="Previous"
        className="flex size-8 items-center justify-center rounded-full text-fg-2 transition-colors hover:bg-canvas hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
      >
        <SkipBack className="size-4" />
      </button>

      <button
        type="button"
        onClick={togglePlay}
        data-testid="music-play-pause"
        aria-label={isPlaying ? "Pause study music" : "Play study music"}
        className="flex size-10 items-center justify-center rounded-full bg-ink text-white shadow-sm transition-all duration-150 hover:scale-[1.03] hover:bg-graphite active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
      >
        {isLoading ? (
          <Loader2 className="size-4 animate-spin text-gold" />
        ) : isPlaying ? (
          <Pause className="size-4 fill-current" />
        ) : (
          <Play className="ml-0.5 size-4 fill-current" />
        )}
      </button>

      <button
        type="button"
        onClick={playNext}
        aria-label="Next soundscape"
        title="Next"
        className="flex size-8 items-center justify-center rounded-full text-fg-2 transition-colors hover:bg-canvas hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
      >
        <SkipForward className="size-4" />
      </button>
    </div>
  );
}
