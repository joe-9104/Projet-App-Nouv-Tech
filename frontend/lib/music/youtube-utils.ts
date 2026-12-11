export interface ParsedYouTubeUrl {
  videoId: string;
  canonicalUrl: string;
  thumbnailUrl: string;
}

const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
]);

export function parseYouTubeUrl(
  rawInput: string,
): { ok: true; data: ParsedYouTubeUrl } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: "Paste a YouTube link first." };
  }
  if (/[<>]/.test(trimmed) || /iframe/i.test(trimmed)) {
    return {
      ok: false,
      error: "Paste a normal YouTube link, not HTML or embed code.",
    };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    return {
      ok: false,
      error: "Invalid URL. Example: https://www.youtube.com/watch?v=...",
    };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, error: "Only http(s) YouTube links are supported." };
  }

  const host = url.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return {
      ok: false,
      error: "Only youtube.com and youtu.be links are supported.",
    };
  }

  let videoId = "";
  if (host === "youtu.be" || host === "www.youtu.be") {
    videoId = url.pathname.replace(/^\/+/, "").split("/")[0] ?? "";
  } else {
    const path = url.pathname;
    if (path === "/watch" || path === "/watch/") {
      videoId = url.searchParams.get("v")?.trim() ?? "";
    } else if (path.startsWith("/live/")) {
      videoId = path.slice("/live/".length).split("/")[0] ?? "";
    } else if (path.startsWith("/shorts/")) {
      videoId = path.slice("/shorts/".length).split("/")[0] ?? "";
    } else if (path.startsWith("/embed/")) {
      videoId = path.slice("/embed/".length).split("/")[0] ?? "";
    }
  }

  if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) {
    return {
      ok: false,
      error: "Could not find a valid 11-character YouTube video ID.",
    };
  }

  return {
    ok: true,
    data: {
      videoId,
      canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    },
  };
}
