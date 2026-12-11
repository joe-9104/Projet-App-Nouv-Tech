interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  loadVideoById: (args: { videoId: string } | string) => void;
  getVideoData?: () => { title?: string; author?: string };
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: {
          data: number;
          target: YTPlayerInstance;
        }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser required"));
  }
  if (window.YT && typeof window.YT.Player === "function") {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => {
      ytApiPromise = null;
      reject(new Error("Timed out loading YouTube audio player."));
    }, 12000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (typeof prev === "function") {
        try {
          prev();
        } catch {
          // Ignore prior handler errors
        }
      }
      if (window.YT && typeof window.YT.Player === "function") {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error("YouTube player API did not initialize."));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        ytApiPromise = null;
        reject(new Error("Could not load YouTube player script."));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function mapError(code: number): string {
  switch (code) {
    case 2:
      return "Invalid YouTube link.";
    case 100:
      return "This YouTube video is private or unavailable.";
    case 101:
    case 150:
      return "This video blocks external playback. Try another link.";
    default:
      return "Could not play this YouTube link. Try another one.";
  }
}

export interface BackgroundYouTubeCallbacks {
  onStateChange: (state: "loading" | "playing" | "paused" | "ended") => void;
  onMeta: (meta: { title?: string; author?: string }) => void;
  onError: (message: string) => void;
}

/**
 * Background YouTube audio playback via the official YouTube IFrame API.
 * Keeps an unobtrusive off-canvas 200x113 player node alive across route changes
 * so no heavy video box clutters the Study Music panel.
 */
export class BackgroundYouTubeEngine {
  private host: HTMLDivElement | null = null;
  private player: YTPlayerInstance | null = null;
  private ready = false;
  private pendingVideoId: string | null = null;
  private currentVideoId: string | null = null;
  private volume = 60;
  private muted = false;
  private callbacks: BackgroundYouTubeCallbacks;

  constructor(callbacks: BackgroundYouTubeCallbacks) {
    this.callbacks = callbacks;
  }

  private ensureHost(): HTMLDivElement | null {
    if (typeof document === "undefined") return null;
    if (!this.host) {
      const container = document.createElement("div");
      container.setAttribute("aria-hidden", "true");
      container.style.position = "fixed";
      container.style.left = "-9999px";
      container.style.bottom = "0";
      container.style.width = "200px";
      container.style.height = "113px";
      container.style.pointerEvents = "none";
      container.style.opacity = "0.001";
      container.style.overflow = "hidden";
      document.body.appendChild(container);
      this.host = container;
    }
    return this.host;
  }

  public async play(videoId: string): Promise<void> {
    this.callbacks.onStateChange("loading");

    if (this.player && this.ready) {
      if (this.currentVideoId === videoId) {
        this.player.playVideo();
      } else {
        this.currentVideoId = videoId;
        this.player.loadVideoById({ videoId });
      }
      return;
    }

    this.pendingVideoId = videoId;
    if (this.player) return; // Still initializing, onReady will play pendingVideoId

    try {
      const YT = await loadYouTubeApi();
      const host = this.ensureHost();
      if (!host) return;
      const targetEl = document.createElement("div");
      host.innerHTML = "";
      host.appendChild(targetEl);

      this.currentVideoId = videoId;
      this.player = new YT.Player(targetEl, {
        width: 200,
        height: 113,
        videoId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          rel: 0,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            this.ready = true;
            try {
              event.target.setVolume(this.volume);
              if (this.muted) {
                event.target.mute();
              } else {
                event.target.unMute();
              }
              const toPlay = this.pendingVideoId ?? this.currentVideoId;
              this.pendingVideoId = null;
              if (toPlay && toPlay !== this.currentVideoId) {
                this.currentVideoId = toPlay;
                event.target.loadVideoById({ videoId: toPlay });
              } else {
                event.target.playVideo();
              }
            } catch {
              // Safe fallback
            }
          },
          onStateChange: (event) => {
            const state = event.data;
            try {
              const data = event.target.getVideoData?.();
              if (data?.title || data?.author) {
                this.callbacks.onMeta({
                  title: data.title || undefined,
                  author: data.author || undefined,
                });
              }
            } catch {
              // Ignore
            }
            if (state === 1) {
              this.callbacks.onStateChange("playing");
            } else if (state === 2) {
              this.callbacks.onStateChange("paused");
            } else if (state === 3) {
              this.callbacks.onStateChange("loading");
            } else if (state === 0) {
              this.callbacks.onStateChange("ended");
            }
          },
          onError: (event) => {
            this.callbacks.onStateChange("paused");
            this.callbacks.onError(mapError(event.data));
          },
        },
      });
    } catch (err: unknown) {
      this.callbacks.onStateChange("paused");
      this.callbacks.onError(
        err instanceof Error
          ? err.message
          : "Could not start YouTube background playback.",
      );
    }
  }

  public pause(): void {
    this.pendingVideoId = null;
    try {
      this.player?.pauseVideo();
    } catch {
      // Ignore if not ready
    }
  }

  public setVolume(volumePercent: number): void {
    this.volume = Math.max(0, Math.min(100, Math.round(volumePercent)));
    if (this.ready) {
      try {
        this.player?.setVolume(this.volume);
      } catch {
        // Ignore
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ready) {
      try {
        if (muted) {
          this.player?.mute();
        } else {
          this.player?.unMute();
        }
      } catch {
        // Ignore
      }
    }
  }

  public destroy(): void {
    this.ready = false;
    this.pendingVideoId = null;
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // Ignore
      }
      this.player = null;
    }
    if (this.host) {
      this.host.remove();
      this.host = null;
    }
  }
}
