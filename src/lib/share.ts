import { track } from "./track";

/**
 * Sharing for everyone, payers or not: the phone's own share sheet where there is one, otherwise
 * links to the big networks plus copy. Each share is pushed to GTM as GA4's recommended `share`
 * event (method, content_type), so it shows in GA4 without mapping.
 */
export type ShareNetwork = "x" | "whatsapp" | "telegram" | "facebook" | "reddit";

export const NETWORK_LABEL: Record<ShareNetwork, string> = {
  x: "X",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  facebook: "Facebook",
  reddit: "Reddit",
};

export function networkUrl(n: ShareNetwork, text: string, url: string): string {
  const t = encodeURIComponent(text);
  const u = encodeURIComponent(url);
  switch (n) {
    case "x":
      return `https://x.com/intent/post?text=${t}&url=${u}`;
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
    case "telegram":
      return `https://t.me/share/url?url=${u}&text=${t}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${u}`;
    case "reddit":
      return `https://www.reddit.com/submit?url=${u}&title=${t}`;
  }
}

export function trackShare(method: string, contentType: string, itemId?: string) {
  track("share", { method, content_type: contentType, ...(itemId ? { item_id: itemId } : {}) });
}

/** Phones (and tablets) with a native share sheet. Desktop browsers get the menu instead. */
export function hasNativeShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
}

/** Opens the native share sheet. true: shared (or the user backed out); false: not available or failed. */
export async function nativeShare(d: { title?: string; text: string; url: string }): Promise<boolean> {
  if (!hasNativeShare()) return false;
  try {
    await navigator.share(d);
    return true;
  } catch (err) {
    return (err as Error)?.name === "AbortError";
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
