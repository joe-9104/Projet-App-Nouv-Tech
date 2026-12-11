import {
  STUDY_SOUNDSCAPES,
  type MusicSource,
  type PersistedMusicState,
  type SavedYouTubeLink,
  type SoundscapeId,
} from "@/lib/music/music-types";

const VALID_IDS = new Set<SoundscapeId>(STUDY_SOUNDSCAPES.map((s) => s.id));

const DEFAULT_STATE: PersistedMusicState = {
  source: "ambient",
  activeId: "deep-focus",
  savedLinks: [],
  activeLinkId: null,
  volume: 60,
  muted: false,
};

function storageKey(userId: string | null | undefined): string {
  return `athenia.music.ambient.${userId || "anon"}.v2`;
}

export function loadMusicState(
  userId: string | null | undefined,
): PersistedMusicState {
  if (typeof window === "undefined") return { ...DEFAULT_STATE };
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<PersistedMusicState>;
    const activeId =
      typeof parsed.activeId === "string" &&
      VALID_IDS.has(parsed.activeId as SoundscapeId)
        ? (parsed.activeId as SoundscapeId)
        : DEFAULT_STATE.activeId;
    const savedLinks: SavedYouTubeLink[] = Array.isArray(parsed.savedLinks)
      ? parsed.savedLinks.filter(
          (l): l is SavedYouTubeLink =>
            Boolean(l) &&
            typeof l === "object" &&
            typeof l.id === "string" &&
            typeof l.videoId === "string" &&
            typeof l.title === "string" &&
            typeof l.url === "string" &&
            typeof l.thumbnailUrl === "string",
        )
      : [];
    const activeLinkId =
      typeof parsed.activeLinkId === "string" &&
      savedLinks.some((l) => l.id === parsed.activeLinkId)
        ? parsed.activeLinkId
        : (savedLinks[0]?.id ?? null);
    const source: MusicSource =
      parsed.source === "youtube" && activeLinkId ? "youtube" : "ambient";
    const volume =
      typeof parsed.volume === "number"
        ? Math.max(0, Math.min(100, Math.round(parsed.volume)))
        : DEFAULT_STATE.volume;
    return {
      source,
      activeId,
      savedLinks,
      activeLinkId,
      volume,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveMusicState(
  userId: string | null | undefined,
  state: PersistedMusicState,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {
    // Ignore private-mode / quota errors
  }
}
