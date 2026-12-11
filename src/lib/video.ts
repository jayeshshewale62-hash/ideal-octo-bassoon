import type { Platform } from "./types";

/**
 * Featured-video links for every platform. A pasted link is reduced to a short, strictly
 * validated reference ("tiktok:7234…", "twitch-clip:Slug") and only that is stored. The
 * embed URL is rebuilt from the reference, so nothing a buyer typed ever reaches an iframe src.
 */
export type VideoKind = "youtube" | "tiktok" | "instagram" | "x" | "twitch-clip" | "twitch-video" | "twitch-channel";

export interface Video {
  kind: VideoKind;
  id: string;
}

const ID_RULES: Record<VideoKind, RegExp> = {
  youtube: /^[A-Za-z0-9_-]{11}$/,
  tiktok: /^\d{15,22}$/,
  instagram: /^[A-Za-z0-9_-]{5,40}$/,
  x: /^\d{1,25}$/,
  "twitch-clip": /^[A-Za-z0-9_-]{3,100}$/,
  "twitch-video": /^\d{5,15}$/,
  "twitch-channel": /^[A-Za-z0-9_]{3,25}$/,
};

export const VIDEO_PLATFORM: Record<VideoKind, Platform> = {
  youtube: "youtube",
  tiktok: "tiktok",
  instagram: "instagram",
  x: "x",
  "twitch-clip": "twitch",
  "twitch-video": "twitch",
  "twitch-channel": "twitch",
};

export const VIDEO_LABEL: Record<VideoKind, string> = {
  youtube: "YouTube video",
  tiktok: "TikTok video",
  instagram: "Instagram reel or post",
  x: "X post",
  "twitch-clip": "Twitch clip",
  "twitch-video": "Twitch video",
  "twitch-channel": "Twitch live stream",
};

/** Paths on twitch.tv that are not channel names. */
const TWITCH_RESERVED = new Set([
  "videos", "directory", "p", "settings", "downloads", "jobs", "turbo", "search", "subscriptions", "inventory",
  "wallet", "friends", "messages", "drops", "store", "prime", "login", "signup", "logout", "privacy", "legal",
  "embed", "popout", "moderator", "dashboard", "following", "team", "event", "u",
]);

function host(url: URL) {
  return url.hostname.toLowerCase().replace(/\.$/, "");
}

function on(h: string, domain: string) {
  return h === domain || h.endsWith(`.${domain}`);
}

function make(kind: VideoKind, id: string | undefined | null): Video | null {
  return id && ID_RULES[kind].test(id) ? { kind, id } : null;
}

/** Turns a pasted link into a Video, or null if it isn't a supported video link. */
export function parseVideoUrl(raw: unknown): Video | null {
  if (typeof raw !== "string") return null;
  const input = raw.trim();
  if (!input || input.length > 500) return null;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const h = host(url);
  const parts = url.pathname.split("/").filter(Boolean);

  if (on(h, "youtu.be")) return make("youtube", parts[0]);
  if (on(h, "youtube.com") || on(h, "youtube-nocookie.com")) {
    const v = url.searchParams.get("v");
    if (v) return make("youtube", v);
    if (["shorts", "embed", "live", "v"].includes(parts[0] ?? "")) return make("youtube", parts[1]);
    return null;
  }

  if (on(h, "tiktok.com")) {
    // tiktok.com/@user/video/ID · /@user/photo/ID · /embed/v2/ID · /player/v1/ID · /v/ID.html
    const i = parts.findIndex((p) => p === "video" || p === "photo");
    if (i >= 0) return make("tiktok", parts[i + 1]);
    if (parts[0] === "embed") return make("tiktok", parts[parts.length - 1]);
    if (parts[0] === "player") return make("tiktok", parts[2]);
    if (parts[0] === "v") return make("tiktok", (parts[1] ?? "").replace(/\.html$/, ""));
    return null;
  }

  if (on(h, "instagram.com")) {
    // instagram.com/reel/CODE · /reels/CODE · /p/CODE · /tv/CODE · /user/reel/CODE
    const i = parts.findIndex((p) => ["reel", "reels", "p", "tv"].includes(p));
    return i >= 0 ? make("instagram", parts[i + 1]) : null;
  }

  if (on(h, "x.com") || on(h, "twitter.com")) {
    // x.com/user/status/ID · /i/status/ID · /i/web/status/ID
    const i = parts.indexOf("status");
    return i >= 0 ? make("x", parts[i + 1]) : null;
  }

  if (on(h, "twitch.tv")) {
    if (h === "clips.twitch.tv") return parts[0] === "embed" ? make("twitch-clip", url.searchParams.get("clip")) : make("twitch-clip", parts[0]);
    if (h === "player.twitch.tv") {
      const vid = url.searchParams.get("video");
      if (vid) return make("twitch-video", vid.replace(/^v/, ""));
      return make("twitch-channel", url.searchParams.get("channel")?.toLowerCase());
    }
    const clip = parts.indexOf("clip");
    if (clip >= 0) return make("twitch-clip", parts[clip + 1]);
    if (parts[0] === "videos") return make("twitch-video", parts[1]);
    if (parts.length === 1 && !TWITCH_RESERVED.has(parts[0].toLowerCase())) return make("twitch-channel", parts[0].toLowerCase());
    return null;
  }

  return null;
}

/** A hint for links that look like a video but can't be read, such as short share links. */
export function videoUrlHint(raw: string): string | null {
  let h = "";
  try {
    h = host(new URL(raw.trim()));
  } catch {
    return null;
  }
  if (h === "vm.tiktok.com" || h === "vt.tiktok.com" || (on(h, "tiktok.com") && new URL(raw.trim()).pathname.startsWith("/t/")))
    return "TikTok short links can't be embedded. Open the video and copy the full tiktok.com/@you/video/… link.";
  if (h === "t.co") return "Shortened t.co links can't be embedded. Copy the post's full x.com/…/status/… link.";
  return null;
}

export function toRef(v: Video): string {
  return `${v.kind}:${v.id}`;
}

/** Reads a stored reference back, re-validating it. */
export function parseRef(ref: unknown): Video | null {
  if (typeof ref !== "string") return null;
  const i = ref.indexOf(":");
  if (i < 1) return null;
  const kind = ref.slice(0, i) as VideoKind;
  if (!(kind in ID_RULES)) return null;
  return make(kind, ref.slice(i + 1));
}

/** The public page for a video: what the webhook re-validates and what "watch on" links point to. */
export function videoPageUrl(v: Video): string {
  switch (v.kind) {
    case "youtube":
      return `https://www.youtube.com/watch?v=${v.id}`;
    case "tiktok":
      return `https://www.tiktok.com/@/video/${v.id}`;
    case "instagram":
      return `https://www.instagram.com/p/${v.id}/`;
    case "x":
      return `https://x.com/i/status/${v.id}`;
    case "twitch-clip":
      return `https://clips.twitch.tv/${v.id}`;
    case "twitch-video":
      return `https://www.twitch.tv/videos/${v.id}`;
    case "twitch-channel":
      return `https://www.twitch.tv/${v.id}`;
  }
}

/** The iframe src. Twitch requires the embedding page's hostname as `parent`. */
export function videoEmbedUrl(v: Video, parentHost: string): string {
  const parent = encodeURIComponent(parentHost || "dontletitdie.online");
  switch (v.kind) {
    case "youtube":
      return `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
    case "tiktok":
      return `https://www.tiktok.com/player/v1/${v.id}?autoplay=1&rel=0&description=1`;
    case "instagram":
      return `https://www.instagram.com/p/${v.id}/embed/`;
    case "x":
      return `https://platform.twitter.com/embed/Tweet.html?id=${v.id}&theme=dark&dnt=true`;
    case "twitch-clip":
      return `https://clips.twitch.tv/embed?clip=${v.id}&parent=${parent}&autoplay=true`;
    case "twitch-video":
      return `https://player.twitch.tv/?video=v${v.id}&parent=${parent}&autoplay=true`;
    case "twitch-channel":
      return `https://player.twitch.tv/?channel=${v.id}&parent=${parent}&autoplay=true`;
  }
}

/** Vertical formats get a phone-shaped frame; the rest are 16:9. */
export function videoShape(kind: VideoKind): "wide" | "tall" | "post" {
  if (kind === "tiktok") return "tall";
  if (kind === "instagram" || kind === "x") return "post";
  return "wide";
}
