/**
 * Savior referral links: a savior's share links carry `?via=<savior id>` (on their own profile
 * page a bare `?via`, meaning "the savior this page is about", keeps the link short). A visitor who arrives
 * through one is counted once per browser (/api/ref), and the savior is remembered (last touch,
 * 7 days) so a save they make later is credited to the savior who brought them (the "Recruiter"
 * badge). Only the savior id is stored, in this browser's localStorage; nothing about the visitor
 * leaves it.
 */
const KEY = "dlid:via";
const SEEN = "dlid:via-seen";
const TTL_MS = 7 * 24 * 3600_000;

export const VIA_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Adds the referral to a share URL: a bare ?via on the savior's own profile URL, else ?via=<id>. */
export function withVia(url: string, saviorId: string | null | undefined): string {
  if (!saviorId || !VIA_RE.test(saviorId)) return url;
  const own = url.split("?")[0].endsWith(`/savior/${saviorId}`);
  return `${url}${url.includes("?") ? "&" : "?"}${own ? "via" : `via=${saviorId}`}`;
}

/** The savior who referred this browser, if the referral is still fresh. */
export function currentVia(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { id, at } = JSON.parse(raw) as { id?: string; at?: number };
    if (typeof id === "string" && VIA_RE.test(id) && typeof at === "number" && Date.now() - at < TTL_MS) return id;
    localStorage.removeItem(KEY);
  } catch {}
  return null;
}

/**
 * Reads ?via= from the address bar: remembers it, counts the visit once per browser per savior,
 * and removes it from the URL so it isn't copied on. Call once on page load.
 */
export function captureVia(): void {
  try {
    const url = new URL(location.href);
    if (!url.searchParams.has("via")) return;
    const id = (url.searchParams.get("via") || /^\/savior\/([^/?#]+)/.exec(url.pathname)?.[1] || "").toLowerCase();
    url.searchParams.delete("via");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    if (!VIA_RE.test(id)) return;
    localStorage.setItem(KEY, JSON.stringify({ id, at: Date.now() }));
    const seen: string[] = JSON.parse(localStorage.getItem(SEEN) || "[]");
    if (seen.includes(id)) return;
    localStorage.setItem(SEEN, JSON.stringify([...seen, id].slice(-50)));
    void fetch("/api/ref", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ via: id }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

/** This browser just became this savior: its own share links must never count as referrals. */
export function markOwnSavior(id: string | null | undefined): void {
  if (!id || !VIA_RE.test(id)) return;
  try {
    const seen: string[] = JSON.parse(localStorage.getItem(SEEN) || "[]");
    if (!seen.includes(id)) localStorage.setItem(SEEN, JSON.stringify([...seen, id].slice(-50)));
    if (currentVia() === id) localStorage.removeItem(KEY);
  } catch {}
}
