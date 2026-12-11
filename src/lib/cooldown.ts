/**
 * Per-user cooldown on $1 sabotages, enforced in /api/checkout BEFORE a Dodo checkout session is
 * created, so nobody is ever charged for a sabotage we would then refuse.
 *
 * A user is identified by up to two privacy-safe keys, and is on cooldown if EITHER is:
 *   ip:<client IP>      stops scripts that clear storage or open new browsers
 *   sid:<browser id>    stops one browser hopping between networks (random id from localStorage)
 * Keys are HMAC-SHA256 with a server secret (COOLDOWN_SALT, else the Dodo webhook secret), so the
 * stored values can't be reversed into IP addresses by brute force the way a plain hash could.
 *
 * Flow: checkout checks both keys, then atomically claims them (a conditional upsert that only
 * succeeds if the key is not on cooldown, so parallel tabs can't all slip through). If Dodo fails
 * to create the session the claim is released. When the payment's webhook applies the sabotage,
 * the keys are moved to that moment, so the cooldown runs from the actual sabotage.
 */

export const DEFAULT_SABOTAGE_COOLDOWN_SECONDS = 180;
const MIN_COOLDOWN = 10;
const MAX_COOLDOWN = 24 * 3600;

export function cooldownSeconds(env: Partial<Env>): number {
  const n = Math.floor(Number(env.SABOTAGE_COOLDOWN_SECONDS));
  return Number.isFinite(n) && n >= MIN_COOLDOWN && n <= MAX_COOLDOWN ? n : DEFAULT_SABOTAGE_COOLDOWN_SECONDS;
}

const enc = new TextEncoder();
let hmacKey: { secret: string; key: CryptoKey } | null = null;

async function keyFor(secret: string): Promise<CryptoKey> {
  if (hmacKey?.secret === secret) return hmacKey.key;
  const key = await crypto.subtle.importKey("raw", enc.encode(`dlid-cooldown:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  hmacKey = { secret, key };
  return key;
}

async function hmacHex(secret: string, value: string): Promise<string> {
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await keyFor(secret), enc.encode(value)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const isCooldownKey = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
export const isBrowserId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{32}$/.test(v);

/** The hashed keys for this request: always the IP, plus the browser id when the client sent one. */
export async function cooldownKeys(secret: string, ip: string, browserId: unknown): Promise<string[]> {
  const keys = [await hmacHex(secret, `ip:${ip}`)];
  if (isBrowserId(browserId)) keys.push(await hmacHex(secret, `sid:${browserId}`));
  return keys;
}

export type ClaimResult = { ok: true; previous: Map<string, number | null> } | { ok: false; retryAfterSeconds: number };

/**
 * Starts a cooldown for these keys, or reports how long is left if any key is still cooling down.
 * `previous` lets the caller undo the claim (releaseCooldown) if the checkout then fails.
 */
export async function claimCooldown(db: D1Database, keys: string[], seconds: number, now = Date.now()): Promise<ClaimResult> {
  const windowMs = seconds * 1000;
  const marks = keys.map((_, i) => `?${i + 1}`).join(",");
  const rows = await db
    .prepare(`SELECT key, last_sabotage_at_ms FROM sabotage_cooldowns WHERE key IN (${marks})`)
    .bind(...keys)
    .all<{ key: string; last_sabotage_at_ms: number }>();
  const previous = new Map<string, number | null>(keys.map((k) => [k, null]));
  let latest = 0;
  for (const r of rows.results) {
    previous.set(r.key, r.last_sabotage_at_ms);
    latest = Math.max(latest, r.last_sabotage_at_ms);
  }
  const retry = (last: number) => ({ ok: false as const, retryAfterSeconds: Math.max(1, Math.ceil((last + windowMs - now) / 1000)) });
  if (latest + windowMs > now) return retry(latest);

  // Conditional upserts in one transaction: a key is only claimed if it isn't cooling down, so of
  // two simultaneous requests only one gets RETURNING rows for every key.
  const results = await db.batch<{ key: string }>([
    ...keys.map((k) =>
      db
        .prepare(
          `INSERT INTO sabotage_cooldowns (key, last_sabotage_at_ms) VALUES (?1, ?2)
           ON CONFLICT(key) DO UPDATE SET last_sabotage_at_ms = excluded.last_sabotage_at_ms
             WHERE sabotage_cooldowns.last_sabotage_at_ms <= ?3
           RETURNING key`,
        )
        .bind(k, now, now - windowMs),
    ),
    // Housekeeping: drop every entry whose cooldown is over (indexed, usually 0-1 rows).
    db.prepare("DELETE FROM sabotage_cooldowns WHERE last_sabotage_at_ms <= ?1").bind(now - windowMs),
  ]);
  const claimed = results.slice(0, keys.length).every((r) => r.results.length === 1);
  if (!claimed) {
    // Lost a race with a parallel request: put back whatever this request changed.
    const changed = keys.filter((_, i) => results[i].results.length === 1);
    await releaseCooldown(db, new Map(changed.map((k) => [k, previous.get(k) ?? null])), now);
    return retry(now);
  }
  return { ok: true, previous };
}

/** Undoes claimCooldown (the checkout session could not be created). Only touches our own claim. */
export async function releaseCooldown(db: D1Database, previous: Map<string, number | null>, claimedAt: number) {
  const stmts = [...previous].map(([k, prev]) =>
    prev == null
      ? db.prepare("DELETE FROM sabotage_cooldowns WHERE key = ?1 AND last_sabotage_at_ms = ?2").bind(k, claimedAt)
      : db.prepare("UPDATE sabotage_cooldowns SET last_sabotage_at_ms = ?3 WHERE key = ?1 AND last_sabotage_at_ms = ?2").bind(k, claimedAt, prev),
  );
  if (stmts.length) await db.batch(stmts);
}

/** Called by the webhook once a sabotage is applied: the cooldown runs from the real sabotage. */
export async function markSabotageApplied(db: D1Database, keys: string[], at = Date.now()) {
  const valid = keys.filter(isCooldownKey).slice(0, 2);
  if (!valid.length) return;
  await db.batch(
    valid.map((k) =>
      db
        .prepare(
          `INSERT INTO sabotage_cooldowns (key, last_sabotage_at_ms) VALUES (?1, ?2)
           ON CONFLICT(key) DO UPDATE SET last_sabotage_at_ms = MAX(last_sabotage_at_ms, excluded.last_sabotage_at_ms)`,
        )
        .bind(k, at),
    ),
  );
}
