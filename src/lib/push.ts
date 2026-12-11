import { formatDuration, formatMMSS } from "./format";
import { advanceSeason } from "./db";
import { SEASON_BREAK_MS } from "./types";
import { sendPush, type PushMessage, type PushTarget, type SendOptions, type VapidKeys } from "./webpush";

/**
 * Web push: who is subscribed, what the clock alerts are, and batched sending.
 *
 * Broadcast alerts ("alerts" topic) are found by checkClock() every minute (the push cron
 * Worker calls /api/push/tick) and queued in push_jobs. drainJobs() sends them in batches small
 * enough for one Worker invocation's subrequest limit; the cron Worker calls tick again while
 * there is more to send. Personal alerts (dethroned, sabotaged) go straight from the webhook.
 */

export const ALERTS_TOPIC = "alerts";
/** Sends per tick call: well under the Workers free-plan limits (50 subrequests, 10 ms CPU). */
export const BATCH = 25;
const MAX_FAILS = 5;

/** Push services browsers use today. Anything else is refused, so the server never posts to arbitrary hosts. */
const PUSH_HOSTS = [
  "fcm.googleapis.com", // Chrome, Edge (Chromium), Opera, Brave, Samsung Internet
  "push.services.mozilla.com", // Firefox (updates.push.services.mozilla.com)
  "push.apple.com", // Safari (web.push.apple.com)
  "notify.windows.com", // legacy Edge (*.notify.windows.com)
];

export function vapidFromEnv(env: Partial<Env>): VapidKeys | null {
  const publicKey = (env.VAPID_PUBLIC_KEY ?? "").trim();
  const privateKey = (env.VAPID_PRIVATE_KEY ?? "").trim();
  if (!/^[A-Za-z0-9_-]{80,90}$/.test(publicKey) || !/^[A-Za-z0-9_-]{40,45}$/.test(privateKey)) return null;
  return { publicKey, privateKey, subject: (env.VAPID_SUBJECT ?? "").trim() || "mailto:support@dontletitdie.online" };
}

/** Validates a PushSubscription.toJSON() from the browser. */
export function parseSubscription(raw: unknown, allowLocal = false): PushTarget | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = typeof r.endpoint === "string" ? r.endpoint.trim() : "";
  const p256dh = typeof r.keys?.p256dh === "string" ? r.keys.p256dh : "";
  const auth = typeof r.keys?.auth === "string" ? r.keys.auth : "";
  if (!endpoint || endpoint.length > 1000) return null;
  if (!/^[A-Za-z0-9_-]{86,88}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,24}$/.test(auth)) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  const h = url.hostname.toLowerCase();
  const known = url.protocol === "https:" && !url.username && !url.password && PUSH_HOSTS.some((p) => h === p || h.endsWith(`.${p}`));
  // Tests point browsers' pushes at a local stand-in service.
  const local = allowLocal && url.protocol === "http:" && (h === "127.0.0.1" || h === "localhost");
  return known || local ? { endpoint: url.toString(), p256dh, auth } : null;
}

export async function subscriptionId(endpoint: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)));
  return Array.from(d.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const isSubId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{32}$/.test(v);

/** Adds or refreshes a browser. Topics are merged, so asking for spotlight alerts never turns clock alerts off. */
export async function saveSubscription(db: D1Database, t: PushTarget, topics: string[], now = Date.now()): Promise<string> {
  const id = await subscriptionId(t.endpoint);
  const prev = await db.prepare("SELECT topics FROM push_subscriptions WHERE id = ?1").bind(id).first<{ topics: string }>();
  const merged = [...new Set([...(prev?.topics ?? "").split(","), ...topics].filter(Boolean))].sort().join(",");
  await db
    .prepare(
      `INSERT INTO push_subscriptions (id, endpoint, p256dh, auth, topics, created_at_ms) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(id) DO UPDATE SET p256dh = ?3, auth = ?4, topics = ?5, fail_count = 0`,
    )
    .bind(id, t.endpoint, t.p256dh, t.auth, merged, now)
    .run();
  return id;
}

export async function removeSubscription(db: D1Database, endpoint: string): Promise<void> {
  const id = await subscriptionId(endpoint);
  await db.batch([
    db.prepare("DELETE FROM push_subscriptions WHERE id = ?1").bind(id),
    db.prepare("DELETE FROM push_owners WHERE sub_id = ?1").bind(id),
  ]);
}

export async function countSubscriptions(db: D1Database): Promise<{ total: number; alerts: number }> {
  const r = await db
    .prepare(`SELECT COUNT(*) AS total, SUM(CASE WHEN ',' || topics || ',' LIKE '%,${ALERTS_TOPIC},%' THEN 1 ELSE 0 END) AS alerts FROM push_subscriptions`)
    .first<{ total: number; alerts: number | null }>();
  return { total: r?.total ?? 0, alerts: r?.alerts ?? 0 };
}

/* ────────────────────────── sending ────────────────────────── */

type SubRow = PushTarget & { id: string };

/** Sends to several browsers at once, then records every outcome in one D1 batch. */
async function deliver(db: D1Database, subs: SubRow[], msg: PushMessage, vapid: VapidKeys, opts: SendOptions, now: number) {
  if (!subs.length) return 0;
  const results = await Promise.all(subs.map((s) => sendPush(s, msg, vapid, opts)));
  const stmts: D1PreparedStatement[] = [];
  results.forEach((r, i) => {
    const id = subs[i].id;
    if (r.ok) stmts.push(db.prepare("UPDATE push_subscriptions SET last_sent_ms = ?2, fail_count = 0 WHERE id = ?1").bind(id, now));
    else if (r.gone || r.status === 403) {
      // 404/410: the browser unsubscribed or the subscription expired. 403: it belongs to other VAPID keys.
      stmts.push(db.prepare("DELETE FROM push_subscriptions WHERE id = ?1").bind(id));
      stmts.push(db.prepare("DELETE FROM push_owners WHERE sub_id = ?1").bind(id));
    } else {
      stmts.push(db.prepare("UPDATE push_subscriptions SET fail_count = fail_count + 1 WHERE id = ?1").bind(id));
      stmts.push(db.prepare(`DELETE FROM push_subscriptions WHERE id = ?1 AND fail_count >= ${MAX_FAILS}`).bind(id));
    }
  });
  await db.batch(stmts);
  return results.filter((r) => r.ok).length;
}

/** Queues a broadcast once; a second call with the same key does nothing. */
export async function enqueue(db: D1Database, key: string, msg: PushMessage, ttlSec: number, maxAgeMs: number, now = Date.now()) {
  const r = await db
    .prepare(
      "INSERT OR IGNORE INTO push_jobs (key, payload, ttl_sec, created_at_ms, expires_at_ms) VALUES (?1, ?2, ?3, ?4, ?5)",
    )
    .bind(key, JSON.stringify(msg), ttlSec, now, now + maxAgeMs)
    .run();
  return (r.meta.changes ?? 0) > 0;
}

/** Sends up to `budget` queued pushes. Returns how many were attempted and whether work remains. */
export async function drainJobs(db: D1Database, vapid: VapidKeys, budget = BATCH, now = Date.now()) {
  let sent = 0;
  // Alerts that sat too long are dropped, not sent late.
  await db.prepare("UPDATE push_jobs SET done = 1 WHERE done = 0 AND expires_at_ms <= ?1").bind(now).run();
  const jobs = await db
    .prepare("SELECT key, payload, ttl_sec, cursor FROM push_jobs WHERE done = 0 ORDER BY created_at_ms")
    .all<{ key: string; payload: string; ttl_sec: number; cursor: string }>();
  for (const job of jobs.results) {
    const limit = budget - sent;
    if (limit <= 0) return { sent, more: true };
    const msg = JSON.parse(job.payload) as PushMessage;
    const subs = await db
      .prepare(
        `SELECT id, endpoint, p256dh, auth FROM push_subscriptions
          WHERE id > ?1 AND ',' || topics || ',' LIKE '%,${ALERTS_TOPIC},%' ORDER BY id LIMIT ?2`,
      )
      .bind(job.cursor, limit)
      .all<SubRow>();
    const rows = subs.results;
    const ok = await deliver(db, rows, msg, vapid, { ttl: job.ttl_sec, urgency: "high", topic: msg.tag }, now);
    sent += rows.length;
    const finished = rows.length < limit;
    await db
      .prepare("UPDATE push_jobs SET cursor = ?2, sent = sent + ?3, done = ?4 WHERE key = ?1")
      .bind(job.key, rows[rows.length - 1]?.id ?? job.cursor, ok, finished ? 1 : 0)
      .run();
    if (!finished) return { sent, more: true };
  }
  return { sent, more: false };
}

/** Sends one push to the browser that bought a spotlight, if it asked for alerts. */
export async function notifyOwner(db: D1Database, vapid: VapidKeys, saviorId: string, msg: PushMessage, ttlSec = 600) {
  const sub = await db
    .prepare(
      `SELECT s.id, s.endpoint, s.p256dh, s.auth FROM push_owners o JOIN push_subscriptions s ON s.id = o.sub_id WHERE o.savior_id = ?1`,
    )
    .bind(saviorId)
    .first<SubRow>();
  if (!sub) return false;
  return (await deliver(db, [sub], msg, vapid, { ttl: ttlSec, urgency: "high", topic: msg.tag }, Date.now())) === 1;
}

export async function linkOwner(db: D1Database, saviorId: string, subId: string) {
  await db
    .prepare("INSERT OR REPLACE INTO push_owners (savior_id, sub_id) SELECT ?1, id FROM push_subscriptions WHERE id = ?2")
    .bind(saviorId, subId)
    .run();
}

/* ────────────────────────── the clock's alerts ────────────────────────── */

export const MESSAGES = {
  launch: (): PushMessage => ({
    title: "⏱️ The clock is live!",
    body: "60:00 and counting. Save it for $2 and take the spotlight, or sabotage it for $1.",
    url: "/?utm_source=push&utm_medium=web_push&utm_campaign=launch",
    tag: "launch",
  }),
  seasonOpen: (season: number): PushMessage => ({
    title: `🏁 Season ${season} is open!`,
    body: `The clock is frozen at 60:00. The first $2 save starts Season ${season} and takes the spotlight.`,
    url: `/?utm_source=push&utm_medium=web_push&utm_campaign=season_${season}`,
    tag: "launch",
  }),
  danger: (sec: number): PushMessage => ({
    title: sec <= 120 ? "🚨 Under 2 minutes left!" : "💣 Under 5 minutes left!",
    body: `${formatMMSS(sec)} on the clock. Save it for $2 before this season dies.`,
    url: "/?utm_source=push&utm_medium=web_push&utm_campaign=danger",
    tag: "danger",
  }),
  dead: (season: number): PushMessage => ({
    title: `☠️ Season ${season} is over.`,
    body: `Nobody saved it in time. See who held on last. Season ${season + 1} opens in ${Math.round(SEASON_BREAK_MS / 60_000)} minutes.`,
    url: "/?utm_source=push&utm_medium=web_push&utm_campaign=dead",
    tag: "dead",
  }),
  dethroned: (byHandle: string, heldSec: number): PushMessage => ({
    title: `👑 @${byHandle} took your spot`,
    body: `You held the spotlight for ${formatDuration(heldSec)}. Take it back for $2.`,
    url: "/?utm_source=push&utm_medium=web_push&utm_campaign=dethroned",
    tag: "you",
  }),
  sabotaged: (byHandle: string, leftSec: number): PushMessage => ({
    title: `🔪 @${byHandle} sabotaged your clock`,
    body: `5:00 shaved off. ${formatMMSS(leftSec)} left while you hold the spotlight.`,
    url: "/?utm_source=push&utm_medium=web_push&utm_campaign=sabotaged",
    tag: "you",
  }),
};

/**
 * Looks at the clock and queues whatever alert is due. Each fires once:
 * launch / season-open once per season, the 5- and 2-minute warnings once per savior's reign,
 * season over once per season.
 */
export async function checkClock(db: D1Database, now = Date.now()): Promise<string[]> {
  await advanceSeason(db, now);
  const s = await db
    .prepare("SELECT expires_at_ms, is_locked, paused_remaining_ms, current_savior_id, season, season_started_at_ms FROM site_state WHERE id = 1")
    .first<{
      expires_at_ms: number;
      is_locked: number;
      paused_remaining_ms: number | null;
      current_savior_id: string | null;
      season: number;
      season_started_at_ms: number | null;
    }>();
  if (!s || s.paused_remaining_ms != null) return [];
  const season = s.season || 1;
  const queued: string[] = [];
  const add = async (key: string, msg: PushMessage, ttl: number, maxAge: number) => {
    if (await enqueue(db, key, msg, ttl, maxAge, now)) queued.push(key);
  };
  const left = s.expires_at_ms - now;
  // Open and waiting for its first save: Season 1's launch alert, or "Season N is open".
  if (s.is_locked === 0 && s.season_started_at_ms == null) {
    if (season === 1) await add("launch", MESSAGES.launch(), 3_600, 10 * 60_000);
    else await add(`open:${season}`, MESSAGES.seasonOpen(season), 3_600, 10 * 60_000);
    return queued;
  }
  if (s.is_locked === 1 || left <= 0) {
    await add(season === 1 ? "dead" : `dead:${season}`, MESSAGES.dead(season), 1_800, 20 * 60_000);
    return queued;
  }
  const reign = s.current_savior_id ?? "none";
  const sec = Math.floor(left / 1000);
  // A save (new reign) or a clock above 5:00 makes any queued warning stale.
  await db
    .prepare("UPDATE push_jobs SET done = 1 WHERE done = 0 AND key LIKE 'danger%' AND (?1 > 300000 OR key NOT LIKE '%:' || ?2)")
    .bind(left, reign)
    .run();
  if (left <= 2 * 60_000) await add(`danger2:${reign}`, MESSAGES.danger(sec), 90, left);
  else if (left <= 5 * 60_000) await add(`danger5:${reign}`, MESSAGES.danger(sec), 240, left - 2 * 60_000);
  return queued;
}
