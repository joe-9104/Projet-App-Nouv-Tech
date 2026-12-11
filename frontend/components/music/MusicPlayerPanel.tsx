"use client";

import { useState, type ComponentType, type FormEvent } from "react";
import {
  AlertCircle,
  CloudRain,
  ExternalLink,
  Headphones,
  Link2,
  Loader2,
  Moon,
  Music,
  Music2,
  Plus,
  Sparkles,
  Trash2,
  Waves,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMusic } from "@/components/music/MusicProvider";
import { MusicControls } from "@/components/music/MusicControls";
import { VolumeControl } from "@/components/music/VolumeControl";
import type { SoundscapeId } from "@/lib/music/music-types";
import { cn } from "@/lib/utils";

const SOUNDSCAPE_ICONS: Record<
  SoundscapeId,
  ComponentType<{ className?: string }>
> = {
  "deep-focus": Sparkles,
  "lofi-chill": Headphones,
  "soft-rain": CloudRain,
  "soft-piano": Music,
  "brown-noise": Waves,
  "night-library": Moon,
};

export function MusicPlayerPanel() {
  const {
    soundscapes,
    source,
    activeSoundscape,
    savedLinks,
    activeLink,
    activeTitle,
    activeSubtitle,
    isPlaying,
    isLoading,
    errorMessage,
    isOpen,
    activeTab,
    closePanel,
    setActiveTab,
    togglePlay,
    selectSoundscape,
    addYouTubeLink,
    selectYouTubeLink,
    removeYouTubeLink,
  } = useMusic();

  const reducedMotion = useReducedMotion();
  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  async function handleAddLink(e: FormEvent) {
    e.preventDefault();
    if (adding) return;
    setUrlError(null);
    setAdding(true);
    try {
      const res = await addYouTubeLink(urlInput);
      if (!res.ok) {
        setUrlError(res.error ?? "Invalid YouTube link.");
        return;
      }
      setUrlInput("");
    } finally {
      setAdding(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          id="athenia-music-panel"
          data-testid="music-player-panel"
          tabIndex={-1}
          aria-label="Athenia Study Music Player"
          onKeyDown={(e) => {
            if (e.code !== "Space" && e.key !== " ") return;
            const target = e.target as HTMLElement | null;
            if (
              target &&
              ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(
                target.tagName,
              )
            ) {
              return;
            }
            e.preventDefault();
            togglePlay();
          }}
          initial={
            reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.98 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }
          }
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="fixed left-3 top-[64px] z-40 max-h-[calc(100dvh-5rem)] w-[min(352px,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-line bg-surface shadow-[0_18px_48px_-16px_rgba(17,17,17,0.22)] sm:left-4 lg:left-[264px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas/85 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-ink text-gold">
                <Music2 className="size-3.5" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xs font-semibold tracking-tight text-fg">
                  Study Music
                </h2>
                <p className="truncate text-[10px] text-fg-3">
                  {isLoading
                    ? "Starting audio…"
                    : isPlaying
                      ? "Playing · keeps running when closed"
                      : "Instant focus audio"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={closePanel}
              data-testid="music-close-button"
              aria-label="Hide music panel (music continues in background)"
              title="Hide panel (keeps playing)"
              className="flex size-7 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-surface hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          </div>

          <div className="space-y-3 p-3.5">
            {/* Active Track & Unified Controls */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-gold-line/70 bg-canvas/90 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-sm font-semibold tracking-tight text-fg"
                  data-testid="music-current-title"
                  title={activeTitle}
                >
                  {activeTitle}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-fg-3">
                  {activeSubtitle}
                </p>
              </div>
              <MusicControls />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/90 px-2.5 py-2 text-[11px] leading-snug text-red-700"
              >
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Simple 2-tab switcher: Built-in Soundscapes vs Saved YouTube Links */}
            <div
              role="tablist"
              aria-label="Audio source"
              className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "ambient"}
                data-testid="music-tab-ambient"
                onClick={() => setActiveTab("ambient")}
                className={cn(
                  "inline-flex h-7 items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium transition-all",
                  activeTab === "ambient"
                    ? "bg-surface text-fg shadow-xs"
                    : "text-fg-3 hover:text-fg",
                )}
              >
                <Sparkles className="size-3" />
                <span>Soundscapes</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "links"}
                data-testid="music-tab-links"
                onClick={() => setActiveTab("links")}
                className={cn(
                  "inline-flex h-7 items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium transition-all",
                  activeTab === "links"
                    ? "bg-surface text-fg shadow-xs"
                    : "text-fg-3 hover:text-fg",
                )}
              >
                <Link2 className="size-3" />
                <span>YouTube Links</span>
                {savedLinks.length > 0 && (
                  <span className="rounded-full bg-gold-soft px-1.5 text-[10px] font-semibold text-[#87620d]">
                    {savedLinks.length}
                  </span>
                )}
              </button>
            </div>

            {activeTab === "ambient" ? (
              <div
                className="grid grid-cols-2 gap-2"
                role="list"
                aria-label="Study soundscapes"
              >
                {soundscapes.map((item) => {
                  const Icon = SOUNDSCAPE_ICONS[item.id];
                  const selected =
                    source === "ambient" && item.id === activeSoundscape.id;
                  const playingThis = selected && isPlaying;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="listitem"
                      data-testid={`music-track-${item.id}`}
                      onClick={() => {
                        if (selected) {
                          togglePlay();
                        } else {
                          selectSoundscape(item.id, true);
                        }
                      }}
                      className={cn(
                        "group flex flex-col items-start rounded-xl border p-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50",
                        selected
                          ? "border-gold-line bg-gold-soft/65 shadow-xs"
                          : "border-line/80 bg-surface hover:border-[#d2d2ce] hover:bg-canvas/60",
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <div
                          className={cn(
                            "flex size-7 items-center justify-center rounded-lg transition-colors",
                            selected
                              ? "bg-ink text-gold"
                              : "bg-canvas text-fg-2 group-hover:text-fg",
                          )}
                        >
                          <Icon className="size-3.5" />
                        </div>
                        {playingThis ? (
                          <span className="rounded-full bg-gold/25 px-1.5 py-0.5 text-[9px] font-semibold text-[#87620d]">
                            Playing
                          </span>
                        ) : (
                          <span className="text-[10px] text-fg-3">
                            {item.mood}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 truncate text-xs font-semibold text-fg">
                        {item.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* Paste & Save YouTube Link */}
                <form
                  onSubmit={handleAddLink}
                  className="space-y-1.5"
                  data-testid="add-youtube-link-form"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={urlInput}
                      onChange={(e) => {
                        setUrlInput(e.target.value);
                        if (urlError) setUrlError(null);
                      }}
                      placeholder="Paste YouTube link (saved automatically)…"
                      aria-label="YouTube link"
                      data-testid="youtube-link-input"
                      className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-canvas px-2.5 text-xs text-fg placeholder:text-fg-3 focus:border-gold focus:bg-surface focus:outline-none focus:ring-2 focus:ring-gold/25"
                    />
                    <button
                      type="submit"
                      disabled={adding}
                      data-testid="youtube-link-submit"
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-ink px-2.5 text-xs font-medium text-white transition-colors hover:bg-graphite disabled:opacity-50"
                    >
                      {adding ? (
                        <Loader2 className="size-3.5 animate-spin text-gold" />
                      ) : (
                        <Plus className="size-3.5 text-gold" />
                      )}
                      <span>Save</span>
                    </button>
                  </div>

                  {urlError && (
                    <div
                      role="alert"
                      data-testid="youtube-link-error"
                      className="flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50/90 px-2.5 py-1.5 text-[11px] text-red-700"
                    >
                      <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                      <span>{urlError}</span>
                    </div>
                  )}
                </form>

                {/* Saved YouTube Links List (Audio-only background playback, zero video box) */}
                {savedLinks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line bg-canvas/60 px-3 py-5 text-center">
                    <p className="text-xs font-medium text-fg">
                      No saved YouTube links yet
                    </p>
                    <p className="mt-1 text-[11px] text-fg-3">
                      Paste any YouTube study mix above. It saves to your
                      account and plays in the background without a video box.
                    </p>
                  </div>
                ) : (
                  <ul
                    className="max-h-[180px] space-y-1.5 overflow-y-auto pr-0.5"
                    data-testid="saved-youtube-links"
                  >
                    {savedLinks.map((link) => {
                      const selected =
                        source === "youtube" && activeLink?.id === link.id;
                      const playingThis = selected && isPlaying;
                      return (
                        <li
                          key={link.id}
                          data-testid={`saved-link-${link.videoId}`}
                          className={cn(
                            "group flex items-center gap-2 rounded-lg border p-2 transition-colors",
                            selected
                              ? "border-gold-line bg-gold-soft/55"
                              : "border-line/70 bg-surface hover:border-[#d2d2ce] hover:bg-canvas/60",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (selected) {
                                togglePlay();
                              } else {
                                selectYouTubeLink(link.id, true);
                              }
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className="truncate text-xs font-medium text-fg">
                              {link.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-fg-3">
                              <span className="truncate">
                                {link.author || "YouTube"}
                              </span>
                              {playingThis && (
                                <span className="rounded-full bg-gold/25 px-1.5 font-semibold text-[#87620d]">
                                  Playing
                                </span>
                              )}
                            </div>
                          </button>

                          <a
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${link.title} on YouTube`}
                            title="Open on YouTube"
                            className="rounded-md p-1 text-fg-3 transition-colors hover:bg-canvas hover:text-fg"
                          >
                            <ExternalLink className="size-3.5" />
                          </a>

                          <button
                            type="button"
                            onClick={() => removeYouTubeLink(link.id)}
                            data-testid={`delete-link-${link.videoId}`}
                            aria-label={`Delete ${link.title}`}
                            title="Remove link"
                            className="rounded-md p-1 text-fg-3 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {/* Volume & Background Note */}
            <div className="space-y-2 border-t border-line pt-2.5">
              <VolumeControl />
              <p className="text-[10px] text-fg-3">
                Runs in the background while you read PDFs, take quizzes, or
                switch pages.
              </p>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
