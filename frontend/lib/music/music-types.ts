export type SoundscapeId =
  | "deep-focus"
  | "lofi-chill"
  | "soft-rain"
  | "soft-piano"
  | "brown-noise"
  | "night-library";

export type MusicSource = "ambient" | "youtube";

export interface StudySoundscape {
  id: SoundscapeId;
  title: string;
  subtitle: string;
  mood: string;
}

export interface SavedYouTubeLink {
  id: string;
  videoId: string;
  title: string;
  author?: string;
  url: string;
  thumbnailUrl: string;
  addedAt: string;
}

export interface PersistedMusicState {
  source: MusicSource;
  activeId: SoundscapeId;
  savedLinks: SavedYouTubeLink[];
  activeLinkId: string | null;
  volume: number; // 0-100
  muted: boolean;
}

export const STUDY_SOUNDSCAPES: StudySoundscape[] = [
  {
    id: "deep-focus",
    title: "Deep Focus",
    subtitle: "Warm ambient pad & steady harmonic calm",
    mood: "Focus",
  },
  {
    id: "lofi-chill",
    title: "Lo-Fi Study",
    subtitle: "Mellow Rhodes chords & soft vinyl warmth",
    mood: "Chill",
  },
  {
    id: "soft-rain",
    title: "Soft Rain",
    subtitle: "Gentle filtered rainfall for deep reading",
    mood: "Nature",
  },
  {
    id: "soft-piano",
    title: "Felt Piano",
    subtitle: "Slow, soothing generative piano notes",
    mood: "Acoustic",
  },
  {
    id: "brown-noise",
    title: "Brown Noise",
    subtitle: "Smooth low-frequency shield against distractions",
    mood: "Noise",
  },
  {
    id: "night-library",
    title: "Night Library",
    subtitle: "Cozy quiet room tone & soft warm shimmer",
    mood: "Ambient",
  },
];
