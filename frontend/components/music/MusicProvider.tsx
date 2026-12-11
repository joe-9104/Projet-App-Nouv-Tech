"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/features/auth/auth-provider";
import {
  STUDY_SOUNDSCAPES,
  type MusicSource,
  type SavedYouTubeLink,
  type SoundscapeId,
  type StudySoundscape,
} from "@/lib/music/music-types";
import { loadMusicState, saveMusicState } from "@/lib/music/music-storage";
import { parseYouTubeUrl } from "@/lib/music/youtube-utils";
import { AmbientAudioEngine } from "@/lib/music/ambient-engine";
import { BackgroundYouTubeEngine } from "@/lib/music/youtube-engine";
import { MusicPlayerPanel } from "@/components/music/MusicPlayerPanel";

export type MusicTab = "ambient" | "links";

export interface AddLinkResult {
  ok: boolean;
  error?: string;
  link?: SavedYouTubeLink;
}

export interface MusicContextValue {
  soundscapes: StudySoundscape[];
  source: MusicSource;
  activeSoundscape: StudySoundscape;
  savedLinks: SavedYouTubeLink[];
  activeLink: SavedYouTubeLink | null;
  activeTitle: string;
  activeSubtitle: string;
  isPlaying: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  volume: number;
  muted: boolean;
  isOpen: boolean;
  activeTab: MusicTab;

  openPanel: () => void;
  closePanel: () => void;
  togglePanel: () => void;
  setActiveTab: (tab: MusicTab) => void;

  togglePlay: () => void;
  selectSoundscape: (id: SoundscapeId, autoPlay?: boolean) => void;
  addYouTubeLink: (rawUrl: string) => Promise<AddLinkResult>;
  selectYouTubeLink: (linkId: string, autoPlay?: boolean) => void;
  removeYouTubeLink: (linkId: string) => void;
  playNext: () => void;
  playPrevious: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

async function fetchYouTubeOEmbed(
  canonicalUrl: string,
): Promise<{ title?: string; author?: string }> {
  if (typeof window === "undefined" || typeof fetch !== "function") return {};
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
      { signal: controller.signal },
    );
    if (!res.ok) return {};
    const json = (await res.json()) as {
      title?: unknown;
      author_name?: unknown;
    };
    return {
      title:
        typeof json.title === "string" && json.title.trim()
          ? json.title.trim()
          : undefined,
      author:
        typeof json.author_name === "string" && json.author_name.trim()
          ? json.author_name.trim()
          : undefined,
    };
  } catch {
    return {};
  } finally {
    window.clearTimeout(timeout);
  }
}

export function MusicProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id != null ? String(user.id) : null;

  const ambientRef = useRef<AmbientAudioEngine | null>(null);
  const youtubeRef = useRef<BackgroundYouTubeEngine | null>(null);
  const hydratedRef = useRef(false);

  const [source, setSource] = useState<MusicSource>("ambient");
  const [activeId, setActiveId] = useState<SoundscapeId>("deep-focus");
  const [savedLinks, setSavedLinks] = useState<SavedYouTubeLink[]>([]);
  const [activeLinkId, setActiveLinkId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [volume, setVolumeState] = useState(60);
  const [muted, setMutedState] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<MusicTab>("ambient");

  const sourceRef = useRef(source);
  const activeIdRef = useRef(activeId);
  const savedLinksRef = useRef(savedLinks);
  const activeLinkIdRef = useRef(activeLinkId);
  const isPlayingRef = useRef(isPlaying);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);
  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);
  useEffect(() => {
    savedLinksRef.current = savedLinks;
  }, [savedLinks]);
  useEffect(() => {
    activeLinkIdRef.current = activeLinkId;
  }, [activeLinkId]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  // Initialize audio engines once for the authenticated session
  useEffect(() => {
    const ambient = new AmbientAudioEngine();
    const yt = new BackgroundYouTubeEngine({
      onStateChange: (state) => {
        if (sourceRef.current !== "youtube") return;
        if (state === "loading") {
          setIsLoading(true);
        } else if (state === "playing") {
          setIsLoading(false);
          setIsPlaying(true);
          setErrorMessage(null);
        } else if (state === "paused") {
          setIsLoading(false);
          setIsPlaying(false);
        } else if (state === "ended") {
          setIsLoading(false);
          const links = savedLinksRef.current;
          if (links.length > 1) {
            const idx = links.findIndex((l) => l.id === activeLinkIdRef.current);
            const next = links[(idx + 1) % links.length];
            setActiveLinkId(next.id);
            void yt.play(next.videoId);
          } else if (links.length === 1) {
            void yt.play(links[0].videoId);
          } else {
            setIsPlaying(false);
          }
        }
      },
      onMeta: (meta) => {
        if (!meta.title && !meta.author) return;
        const currentId = activeLinkIdRef.current;
        if (!currentId) return;
        setSavedLinks((prev) =>
          prev.map((l) =>
            l.id === currentId
              ? {
                  ...l,
                  title: meta.title || l.title,
                  author: meta.author || l.author,
                }
              : l,
          ),
        );
      },
      onError: (msg) => {
        setIsLoading(false);
        setIsPlaying(false);
        setErrorMessage(msg);
      },
    });

    ambientRef.current = ambient;
    youtubeRef.current = yt;

    return () => {
      ambient.destroy();
      yt.destroy();
      ambientRef.current = null;
      youtubeRef.current = null;
    };
  }, []);

  // Hydrate saved preferences & YouTube links per authenticated user
  useEffect(() => {
    const saved = loadMusicState(userId);
    queueMicrotask(() => {
      setSource(saved.source);
      setActiveId(saved.activeId);
      setSavedLinks(saved.savedLinks);
      setActiveLinkId(saved.activeLinkId);
      setVolumeState(saved.volume);
      setMutedState(saved.muted);
      ambientRef.current?.setVolume(saved.volume);
      ambientRef.current?.setMuted(saved.muted);
      youtubeRef.current?.setVolume(saved.volume);
      youtubeRef.current?.setMuted(saved.muted);
      hydratedRef.current = true;
    });
  }, [userId]);

  // Persist user preferences & saved links
  useEffect(() => {
    if (!hydratedRef.current) return;
    saveMusicState(userId, {
      source,
      activeId,
      savedLinks,
      activeLinkId,
      volume,
      muted,
    });
  }, [userId, source, activeId, savedLinks, activeLinkId, volume, muted]);

  // Escape hides panel without stopping background music
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const activeSoundscape = useMemo(
    () =>
      STUDY_SOUNDSCAPES.find((s) => s.id === activeId) ?? STUDY_SOUNDSCAPES[0],
    [activeId],
  );

  const activeLink = useMemo(
    () => savedLinks.find((l) => l.id === activeLinkId) ?? null,
    [savedLinks, activeLinkId],
  );

  const activeTitle =
    source === "youtube" && activeLink
      ? activeLink.title
      : activeSoundscape.title;

  const activeSubtitle =
    source === "youtube" && activeLink
      ? `${activeLink.author || "YouTube"} · Background audio`
      : activeSoundscape.subtitle;

  const openPanel = useCallback(() => setIsOpen(true), []);
  const closePanel = useCallback(() => setIsOpen(false), []);
  const togglePanel = useCallback(() => setIsOpen((prev) => !prev), []);

  const selectSoundscape = useCallback((id: SoundscapeId, autoPlay = true) => {
    setErrorMessage(null);
    setIsLoading(false);
    setSource("ambient");
    setActiveId(id);
    youtubeRef.current?.pause();
    const ambient = ambientRef.current;
    if (!ambient) return;
    if (autoPlay || isPlayingRef.current) {
      ambient.setVolume(volumeRef.current);
      ambient.setMuted(mutedRef.current);
      void ambient.play(id);
      setIsPlaying(true);
    }
  }, []);

  const selectYouTubeLink = useCallback((linkId: string, autoPlay = true) => {
    const link = savedLinksRef.current.find((l) => l.id === linkId);
    if (!link) return;
    setErrorMessage(null);
    setSource("youtube");
    setActiveLinkId(link.id);
    ambientRef.current?.pause();
    if (autoPlay || isPlayingRef.current) {
      youtubeRef.current?.setVolume(volumeRef.current);
      youtubeRef.current?.setMuted(mutedRef.current);
      void youtubeRef.current?.play(link.videoId);
    }
  }, []);

  const togglePlay = useCallback(() => {
    setErrorMessage(null);
    if (sourceRef.current === "youtube") {
      const link = savedLinksRef.current.find(
        (l) => l.id === activeLinkIdRef.current,
      );
      if (!link) {
        selectSoundscape(activeIdRef.current, true);
        return;
      }
      if (isPlayingRef.current) {
        youtubeRef.current?.pause();
        setIsPlaying(false);
      } else {
        ambientRef.current?.pause();
        youtubeRef.current?.setVolume(volumeRef.current);
        youtubeRef.current?.setMuted(mutedRef.current);
        void youtubeRef.current?.play(link.videoId);
      }
      return;
    }

    const ambient = ambientRef.current;
    if (!ambient) return;
    if (isPlayingRef.current) {
      ambient.pause();
      setIsPlaying(false);
    } else {
      youtubeRef.current?.pause();
      ambient.setVolume(volumeRef.current);
      ambient.setMuted(mutedRef.current);
      void ambient.play(activeIdRef.current);
      setIsPlaying(true);
    }
  }, [selectSoundscape]);

  const addYouTubeLink = useCallback(
    async (rawUrl: string): Promise<AddLinkResult> => {
      const parsed = parseYouTubeUrl(rawUrl);
      if (!parsed.ok) {
        return { ok: false, error: parsed.error };
      }

      const existing = savedLinksRef.current.find(
        (l) => l.videoId === parsed.data.videoId,
      );
      if (existing) {
        selectYouTubeLink(existing.id, true);
        return { ok: true, link: existing };
      }

      const meta = await fetchYouTubeOEmbed(parsed.data.canonicalUrl);
      const link: SavedYouTubeLink = {
        id: `yt-${parsed.data.videoId}-${Date.now().toString(36)}`,
        videoId: parsed.data.videoId,
        title: meta.title ?? `YouTube Audio (${parsed.data.videoId})`,
        author: meta.author ?? "YouTube",
        url: parsed.data.canonicalUrl,
        thumbnailUrl: parsed.data.thumbnailUrl,
        addedAt: new Date().toISOString(),
      };

      const nextLinks = [link, ...savedLinksRef.current];
      savedLinksRef.current = nextLinks;
      setSavedLinks(nextLinks);
      setActiveLinkId(link.id);
      setSource("youtube");
      setErrorMessage(null);
      ambientRef.current?.pause();
      youtubeRef.current?.setVolume(volumeRef.current);
      youtubeRef.current?.setMuted(mutedRef.current);
      void youtubeRef.current?.play(link.videoId);

      return { ok: true, link };
    },
    [selectYouTubeLink],
  );

  const removeYouTubeLink = useCallback((linkId: string) => {
    const next = savedLinksRef.current.filter((l) => l.id !== linkId);
    const wasActive =
      sourceRef.current === "youtube" && activeLinkIdRef.current === linkId;
    setSavedLinks(next);

    if (wasActive) {
      if (next.length > 0) {
        setActiveLinkId(next[0].id);
        if (isPlayingRef.current) {
          void youtubeRef.current?.play(next[0].videoId);
        }
      } else {
        youtubeRef.current?.pause();
        setActiveLinkId(null);
        setSource("ambient");
        setIsPlaying(false);
        setIsLoading(false);
      }
    }
  }, []);

  const playNext = useCallback(() => {
    if (sourceRef.current === "youtube" && savedLinksRef.current.length > 1) {
      const idx = savedLinksRef.current.findIndex(
        (l) => l.id === activeLinkIdRef.current,
      );
      const next =
        savedLinksRef.current[(idx + 1) % savedLinksRef.current.length];
      selectYouTubeLink(next.id, true);
      return;
    }
    const idx = STUDY_SOUNDSCAPES.findIndex(
      (s) => s.id === activeIdRef.current,
    );
    const next = STUDY_SOUNDSCAPES[(idx + 1) % STUDY_SOUNDSCAPES.length];
    selectSoundscape(next.id, true);
  }, [selectSoundscape, selectYouTubeLink]);

  const playPrevious = useCallback(() => {
    if (sourceRef.current === "youtube" && savedLinksRef.current.length > 1) {
      const idx = savedLinksRef.current.findIndex(
        (l) => l.id === activeLinkIdRef.current,
      );
      const prev =
        savedLinksRef.current[
          (idx - 1 + savedLinksRef.current.length) %
            savedLinksRef.current.length
        ];
      selectYouTubeLink(prev.id, true);
      return;
    }
    const idx = STUDY_SOUNDSCAPES.findIndex(
      (s) => s.id === activeIdRef.current,
    );
    const prev =
      STUDY_SOUNDSCAPES[
        (idx - 1 + STUDY_SOUNDSCAPES.length) % STUDY_SOUNDSCAPES.length
      ];
    selectSoundscape(prev.id, true);
  }, [selectSoundscape, selectYouTubeLink]);

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVolume)));
    setVolumeState(clamped);
    ambientRef.current?.setVolume(clamped);
    youtubeRef.current?.setVolume(clamped);
    if (clamped > 0) {
      setMutedState(false);
      ambientRef.current?.setMuted(false);
      youtubeRef.current?.setMuted(false);
    } else {
      setMutedState(true);
      ambientRef.current?.setMuted(true);
      youtubeRef.current?.setMuted(true);
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMutedState((prev) => {
      const next = !prev;
      ambientRef.current?.setMuted(next);
      youtubeRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const value = useMemo<MusicContextValue>(
    () => ({
      soundscapes: STUDY_SOUNDSCAPES,
      source,
      activeSoundscape,
      savedLinks,
      activeLink,
      activeTitle,
      activeSubtitle,
      isPlaying,
      isLoading,
      errorMessage,
      volume,
      muted,
      isOpen,
      activeTab,
      openPanel,
      closePanel,
      togglePanel,
      setActiveTab,
      togglePlay,
      selectSoundscape,
      addYouTubeLink,
      selectYouTubeLink,
      removeYouTubeLink,
      playNext,
      playPrevious,
      setVolume,
      toggleMute,
    }),
    [
      source,
      activeSoundscape,
      savedLinks,
      activeLink,
      activeTitle,
      activeSubtitle,
      isPlaying,
      isLoading,
      errorMessage,
      volume,
      muted,
      isOpen,
      activeTab,
      openPanel,
      closePanel,
      togglePanel,
      togglePlay,
      selectSoundscape,
      addYouTubeLink,
      selectYouTubeLink,
      removeYouTubeLink,
      playNext,
      playPrevious,
      setVolume,
      toggleMute,
    ],
  );

  return (
    <MusicContext.Provider value={value}>
      {children}
      <MusicPlayerPanel />
    </MusicContext.Provider>
  );
}

export function useMusic(): MusicContextValue {
  const ctx = useContext(MusicContext);
  if (!ctx) {
    throw new Error("useMusic must be used within a MusicProvider");
  }
  return ctx;
}
