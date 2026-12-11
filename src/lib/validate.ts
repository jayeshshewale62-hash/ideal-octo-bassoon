import type { CheckoutKind, Platform } from "./types";

/** Strict HTTPS allowlist. Subdomains (www., m., vm., …) of these are accepted. */
export const ALLOWED_HOSTS = ["youtube.com", "youtu.be", "instagram.com", "x.com", "twitter.com", "tiktok.com", "twitch.tv"] as const;

export const PLATFORM_HOSTS: Record<Platform, readonly string[]> = {
  youtube: ["youtube.com", "youtu.be"],
  instagram: ["instagram.com"],
  x: ["x.com", "twitter.com"],
  tiktok: ["tiktok.com"],
  twitch: ["twitch.tv"],
};

export const PLATFORMS: Platform[] = ["youtube", "twitch", "tiktok", "instagram", "x"];

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

function hostMatches(hostname: string, allowed: readonly string[]): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  return allowed.some((a) => h === a || h.endsWith(`.${a}`));
}

function isYouTubeHost(hostname: string) {
  return hostMatches(hostname, PLATFORM_HOSTS.youtube);
}

/**
 * Returns a cleaned, absolute HTTPS URL on the allowlist, or null.
 * Strips credentials, ports, fragments and every query param except YouTube `v`.
 */
export function sanitizeUrl(raw: unknown, allowed: readonly string[] = ALLOWED_HOSTS): string | null {
  if (typeof raw !== "string") return null;
  const input = raw.trim();
  if (!input || input.length > 500) return null;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password || url.port) return null;
  if (!hostMatches(url.hostname, allowed)) return null;

  const keepV = isYouTubeHost(url.hostname) ? url.searchParams.get("v") : null;
  url.search = "";
  url.hash = "";
  if (keepV && YT_ID.test(keepV)) url.searchParams.set("v", keepV);
  return url.toString();
}

/** Extracts an 11-char YouTube video ID from watch, youtu.be, shorts, embed and live URLs. */
export function extractYouTubeId(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !isYouTubeHost(url.hostname)) return null;
  const host = url.hostname.toLowerCase();
  let id: string | null = null;
  if (host === "youtu.be" || host.endsWith(".youtu.be")) {
    id = url.pathname.split("/").filter(Boolean)[0] ?? null;
  } else {
    const v = url.searchParams.get("v");
    if (v) id = v;
    else {
      const parts = url.pathname.split("/").filter(Boolean);
      if (["shorts", "embed", "live", "v"].includes(parts[0] ?? "")) id = parts[1] ?? null;
    }
  }
  return id && YT_ID.test(id) ? id : null;
}

/** Removes control chars / zero-width tricks / angle brackets, collapses whitespace, caps length. */
export function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  return raw
    .normalize("NFKC")
    .replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** "@Some.Handle" → "Some.Handle" (letters, digits, _ and . only) */
export function cleanHandle(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/^@+/, "").replace(/[^A-Za-z0-9_.]/g, "").slice(0, 30);
}

export function isPlatform(v: unknown): v is Platform {
  return typeof v === "string" && (PLATFORMS as string[]).includes(v);
}

export const LIMITS = { name: 40, handle: 30, message: 80 } as const;

export interface SaveInput {
  kind: "save" | "mega";
  name: string;
  handle: string;
  platform: Platform;
  message: string;
  profileUrl: string;
  youtubeVideoId: string | null;
}

export interface SabotageInput {
  kind: "sabotage";
  name: string;
  handle: string;
  platform: Platform;
  message: string;
}

export type CheckoutInput = SaveInput | SabotageInput;

type Result<T> = { ok: true; data: T } | { ok: false; error: string; field?: string };

export function validateCheckout(body: Record<string, unknown>): Result<CheckoutInput> {
  const kind = body.kind as CheckoutKind;
  if (kind !== "save" && kind !== "mega" && kind !== "sabotage") {
    return { ok: false, error: "Pick a move: save, mega or sabotage.", field: "kind" };
  }
  const handle = cleanHandle(body.handle);
  if (handle.length < 2) return { ok: false, error: "Enter your @handle (2–30 letters, numbers, _ or .).", field: "handle" };
  if (!isPlatform(body.platform)) return { ok: false, error: "Pick your platform.", field: "platform" };
  const platform = body.platform;
  const message = cleanText(body.message, LIMITS.message);

  if (kind === "sabotage") {
    const name = cleanText(body.name, LIMITS.name) || handle;
    return { ok: true, data: { kind, name, handle, platform, message } };
  }

  const name = cleanText(body.name, LIMITS.name);
  if (!name) return { ok: false, error: "Enter your display name.", field: "name" };

  const profileUrl = sanitizeUrl(body.profileUrl, PLATFORM_HOSTS[platform]);
  if (!profileUrl) {
    return {
      ok: false,
      error: `Profile URL must be an https:// link on ${PLATFORM_HOSTS[platform].join(" or ")}.`,
      field: "profileUrl",
    };
  }

  let youtubeVideoId: string | null = null;
  const rawYt = typeof body.youtubeUrl === "string" ? body.youtubeUrl.trim() : "";
  if (rawYt) {
    youtubeVideoId = extractYouTubeId(rawYt);
    if (!youtubeVideoId) {
      return { ok: false, error: "That isn't a valid YouTube video or Shorts URL.", field: "youtubeUrl" };
    }
  }
  return { ok: true, data: { kind, name, handle, platform, message, profileUrl, youtubeVideoId } };
}
