/**
 * Live link previews. When a link to the home page is shared, the preview image shows the
 * clock as it is at that moment. The images are pre-rendered (scripts/og/live.mjs) into
 * public/og/live/: one each for "starting soon" and "died", one per minute under 10 minutes,
 * then one per 5 minutes up to 60.
 */
export function liveOgKey(opts: { paused: boolean; locked: boolean; remainingSec: number }): string {
  if (opts.locked || opts.remainingSec <= 0) return "dead";
  if (opts.paused) return "soon";
  const m = Math.min(60, Math.ceil(opts.remainingSec / 60));
  return `m${m <= 10 ? m : Math.ceil(m / 5) * 5}`;
}

export function liveOgImage(appUrl: string, key: string): string {
  return `${appUrl}/og/live/${key}.png`;
}

export const LIVE_OG_ALT: Record<string, string> = {
  soon: "The internet's 60-minute clock is starting soon",
  dead: "The clock hit 00:00: this season is over and a new one starts soon",
};
export function liveOgAlt(key: string): string {
  if (LIVE_OG_ALT[key]) return LIVE_OG_ALT[key];
  const m = Number(key.slice(1));
  return m <= 1 ? "Less than a minute left on the internet's clock" : `Less than ${m} minutes left on the internet's clock`;
}

/** A home-page link for sharing. The ?t= (the current minute) makes each share a fresh URL for preview caches. */
export function liveShareUrl(appUrl: string, now = Date.now()): string {
  return `${appUrl}/?t=${Math.floor(now / 60_000).toString(36)}`;
}
