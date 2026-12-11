/** Browser side of web push: support checks, subscribe, unsubscribe. */

const STORE = "dlid:push";

export type PushSupport = "ok" | "ios-install" | "unsupported";
export type PushState = "loading" | "unavailable" | "ios-install" | "denied" | "off" | "on";

interface Stored {
  id: string;
  alerts: boolean;
}

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (ok) return "ok";
  // iPhone and iPad only allow web push for sites added to the Home Screen (iOS 16.4+).
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia("(display-mode: standalone)").matches;
  return ios && !standalone ? "ios-install" : "unsupported";
}

export function readStored(): Stored | null {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) || "null") as Stored | null;
    return v && /^[0-9a-f]{32}$/.test(v.id) ? v : null;
  } catch {
    return null;
  }
}

function writeStored(v: Stored | null) {
  try {
    if (v) localStorage.setItem(STORE, JSON.stringify(v));
    else localStorage.removeItem(STORE);
  } catch {}
}

let configPromise: Promise<string | null> | null = null;
/** The server's public VAPID key, or null while push is off on the server. */
export function pushPublicKey(): Promise<string | null> {
  configPromise ??= fetch("/api/push/config")
    .then((r) => (r.ok ? (r.json() as Promise<{ enabled?: boolean; publicKey?: string }>) : { enabled: false }))
    .then((c: { enabled?: boolean; publicKey?: string }) => (c.enabled && c.publicKey ? c.publicKey : null))
    .catch(() => null);
  return configPromise;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function readPushState(): Promise<PushState> {
  const support = pushSupport();
  if (support !== "ok") return support === "ios-install" ? "ios-install" : "unavailable";
  if (!(await pushPublicKey())) return "unavailable";
  if (Notification.permission === "denied") return "denied";
  const stored = readStored();
  if (!stored?.alerts || Notification.permission !== "granted") return "off";
  return (await currentSubscription().catch(() => null)) ? "on" : "off";
}

function keyBytes(b64u: string): Uint8Array {
  const b = atob(b64u.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64u.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

/**
 * Asks for permission (call straight from a click: Safari requires it) and registers this
 * browser. alerts: true for clock alerts; false for alerts about your own spotlight only.
 * Returns the subscription id, which a checkout can carry.
 */
export async function enablePush(publicKey: string, alerts: boolean): Promise<string> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notifications are blocked for this site. Allow them in your browser's site settings, then try again."
        : "Notifications weren't allowed.",
    );
  }
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const key = keyBytes(publicKey);
  let sub = await reg.pushManager.getSubscription();
  // A subscription made with other server keys can't receive our pushes.
  const existing = sub?.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
  if (sub && existing && existing.join() !== key.join()) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource });

  const prev = readStored();
  const wantAlerts = alerts || !!prev?.alerts;
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: sub.toJSON(), alerts: wantAlerts }),
  });
  const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
  if (!res.ok || !data.id) throw new Error(data.error || "Couldn't turn on notifications. Please try again.");
  writeStored({ id: data.id, alerts: wantAlerts });
  return data.id;
}

/** Turns every notification off for this browser. */
export async function disablePush(): Promise<void> {
  const sub = await currentSubscription().catch(() => null);
  if (sub) {
    await fetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  writeStored(null);
}
