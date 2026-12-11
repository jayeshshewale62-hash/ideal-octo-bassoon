import { PIONEER_LIMIT } from "./badges";
import { CLOCK_DURATION_MS, PANIC_FLOOR_MS, REACTIONS, SABOTAGE_MS } from "./types";
import type { BattleEvent, Platform, Savior, SiteState, Snapshot } from "./types";
import type { SabotageInput, SaveInput } from "./validate";

/* ────────────────────────── row mapping ────────────────────────── */

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);
const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

function toState(r: Row): SiteState {
  let reactions: Record<string, number> = {};
  try {
    reactions = JSON.parse(str(r.reactions_json) || "{}");
  } catch {}
  return {
    expires_at_ms: num(r.expires_at_ms),
    is_locked: num(r.is_locked) === 1,
    current_savior_id: (r.current_savior_id as string | null) ?? null,
    total_saves: num(r.total_saves),
    total_sabotages: num(r.total_sabotages),
    total_pool_cents: num(r.total_pool_cents),
    total_clicks: num(r.total_clicks),
    closest_save_sec: numOrNull(r.closest_save_sec),
    closest_save_handle: (r.closest_save_handle as string | null) ?? null,
    reactions,
    updated_at_ms: num(r.updated_at_ms),
    paused_remaining_ms: numOrNull(r.paused_remaining_ms),
  };
}

export function toSavior(r: Row): Savior {
  return {
    id: str(r.id),
    name: str(r.name),
    handle: str(r.handle),
    platform: str(r.platform) as Platform,
    profile_url: str(r.profile_url),
    // Rows from before video_ref existed only have a YouTube id.
    video_ref: (r.video_ref as string | null) || (r.youtube_video_id ? `youtube:${r.youtube_video_id as string}` : null),
    message: str(r.message),
    is_mega: num(r.is_mega) === 1,
    paid_cents: num(r.paid_cents),
    saved_with_sec: num(r.saved_with_sec),
    claimed_at_ms: num(r.claimed_at_ms),
    dethroned_at_ms: numOrNull(r.dethroned_at_ms),
    held_seconds: num(r.held_seconds),
    clicks: num(r.clicks),
    is_pioneer: num(r.is_pioneer) === 1,
  };
}

function toEvent(r: Row): BattleEvent {
  return {
    id: str(r.id),
    event_type: str(r.event_type) as BattleEvent["event_type"],
    actor_name: str(r.actor_name),
    actor_handle: str(r.actor_handle),
    platform: str(r.platform) as Platform,
    message: str(r.message),
    amount_cents: num(r.amount_cents),
    remaining_sec_snapshot: num(r.remaining_sec_snapshot),
    created_at_ms: num(r.created_at_ms),
  };
}

/**
 * is_pioneer: claimed no later than the 100th savior ever (hidden ones count: they still saved the
 * clock). The subquery is uncorrelated, so SQLite runs it once per statement and it walks at most
 * 100 rows of idx_saviors_claimed. Fewer than 100 saviors so far → everyone is a pioneer.
 */
const SAVIOR_COLS =
  "id,name,handle,platform,profile_url,youtube_video_id,video_ref,message,is_mega,paid_cents,saved_with_sec,claimed_at_ms,dethroned_at_ms,held_seconds,clicks," +
  `CASE WHEN saviors.claimed_at_ms <= COALESCE((SELECT p.claimed_at_ms FROM saviors p ORDER BY p.claimed_at_ms LIMIT 1 OFFSET ${PIONEER_LIMIT - 1}), 9e18) THEN 1 ELSE 0 END AS is_pioneer`;
const EVENT_COLS =
  "id,event_type,actor_name,actor_handle,platform,message,amount_cents,remaining_sec_snapshot,created_at_ms";

/* ────────────────────────── lock on expiry ────────────────────────── */

/** Locks the site forever and banks the Final Savior's survival time (no-op unless expired). */
function lockStatements(db: D1Database, now: number): D1PreparedStatement[] {
  return [
    db
      .prepare("UPDATE site_state SET is_locked = 1, updated_at_ms = ?1 WHERE id = 1 AND is_locked = 0 AND paused_remaining_ms IS NULL AND expires_at_ms <= ?1")
      .bind(now),
    db.prepare(
      `UPDATE saviors
          SET dethroned_at_ms = (SELECT expires_at_ms FROM site_state WHERE id = 1),
              held_seconds    = MAX(0, CAST(((SELECT expires_at_ms FROM site_state WHERE id = 1) - claimed_at_ms) / 1000 AS INTEGER))
        WHERE id = (SELECT current_savior_id FROM site_state WHERE id = 1)
          AND dethroned_at_ms IS NULL
          AND (SELECT is_locked FROM site_state WHERE id = 1) = 1`,
    ),
  ];
}

/* ────────────────────────── snapshot (read path) ────────────────────────── */

/**
 * Isolate-level memo: the heavy parts (current savior, top 3, battle log) are only
 * re-read when site_state.updated_at_ms changes. A typical poll therefore reads ONE row,
 * keeping a viral audience comfortably inside D1's free 5M rows/day.
 */
let memo: { version: number; current: Savior | null; top: Savior[]; events: BattleEvent[] } | null = null;

export async function getSnapshot(db: D1Database, now = Date.now(), waitlistGoal = 100): Promise<Snapshot> {
  let row = await db.prepare("SELECT * FROM site_state WHERE id = 1").first<Row>();
  if (!row) throw new Error("site_state row missing — run migrations/0001_init.sql");

  if (num(row.is_locked) === 0 && row.paused_remaining_ms == null && num(row.expires_at_ms) <= now) {
    await db.batch(lockStatements(db, now));
    row = (await db.prepare("SELECT * FROM site_state WHERE id = 1").first<Row>())!;
    memo = null;
  }

  const siteState = toState(row);
  const serverNowMs = Date.now();
  // While paused, present the frozen time as "expires N ms from now" so every reader of
  // expires_at_ms (SSR title, profile pages) sees the held value.
  if (siteState.paused_remaining_ms != null) siteState.expires_at_ms = serverNowMs + siteState.paused_remaining_ms;
  if (!memo || memo.version !== siteState.updated_at_ms) {
    const [cur, top, events] = await db.batch<Row>([
      db.prepare(`SELECT ${SAVIOR_COLS} FROM saviors WHERE id = ?1 AND is_hidden = 0`).bind(siteState.current_savior_id ?? ""),
      db.prepare(
        `SELECT ${SAVIOR_COLS} FROM saviors WHERE is_hidden = 0 AND dethroned_at_ms IS NOT NULL ORDER BY held_seconds DESC LIMIT 3`,
      ),
      db.prepare(`SELECT ${EVENT_COLS} FROM battle_events WHERE is_hidden = 0 ORDER BY created_at_ms DESC LIMIT 25`),
    ]);
    memo = {
      version: siteState.updated_at_ms,
      current: cur.results[0] ? toSavior(cur.results[0]) : null,
      top: top.results.map(toSavior),
      events: events.results.map(toEvent),
    };
  }

  // The launch list is only shown before launch, so only count it then.
  const waitlistCount = siteState.paused_remaining_ms != null ? await countWaitlist(db) : null;

  return {
    serverNowMs,
    siteState,
    currentSavior: memo.current,
    longestSurvivors: memo.top,
    recentEvents: memo.events,
    demo: false,
    waitlistCount,
    waitlistGoal,
  };
}

/* ────────────────────────── payments (write path) ────────────────────────── */

export type ApplyResult =
  | { status: "applied"; remainingSec: number; saviorId?: string }
  | { status: "duplicate" }
  | { status: "locked" };

/**
 * Every statement after the event INSERT is guarded on that freshly-generated event id
 * existing, so the whole batch (one atomic D1 transaction) either fully applies or no-ops:
 *  - duplicate payment_id → INSERT OR IGNORE skips → nothing else runs
 *  - locked / expired clock → INSERT's WHERE fails → nothing else runs
 */
async function finish(results: D1Result<Row>[], saviorId?: string): Promise<ApplyResult> {
  const applied = results[results.length - 2].results[0];
  if (applied) {
    memo = null;
    return { status: "applied", remainingSec: num(applied.remaining_sec_snapshot), saviorId };
  }
  if (results[results.length - 1].results[0]) return { status: "duplicate" };
  return { status: "locked" };
}

export async function applySavePayment(
  db: D1Database,
  input: SaveInput,
  paymentId: string,
  amountCents: number,
  now = Date.now(),
): Promise<ApplyResult> {
  const evId = crypto.randomUUID();
  const saviorId = crypto.randomUUID();
  const type = input.kind === "mega" ? "mega_save" : "save";
  const exists = "EXISTS (SELECT 1 FROM battle_events WHERE id = ?1)";

  const results = await db.batch<Row>([
    ...lockStatements(db, now),
    db
      .prepare(
        `INSERT OR IGNORE INTO battle_events
           (id, payment_id, event_type, actor_name, actor_handle, platform, message, amount_cents, remaining_sec_snapshot, created_at_ms)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, MAX(0, CAST((expires_at_ms - ?9) / 1000 AS INTEGER)), ?9
           FROM site_state WHERE id = 1 AND is_locked = 0 AND paused_remaining_ms IS NULL AND expires_at_ms > ?9`,
      )
      .bind(evId, paymentId, type, input.name, input.handle, input.platform, input.message, amountCents, now),
    db
      .prepare(
        `UPDATE saviors SET dethroned_at_ms = ?2, held_seconds = MAX(0, CAST((?2 - claimed_at_ms) / 1000 AS INTEGER))
          WHERE id = (SELECT current_savior_id FROM site_state WHERE id = 1) AND dethroned_at_ms IS NULL AND ${exists}`,
      )
      .bind(evId, now),
    db
      .prepare(
        `INSERT INTO saviors
           (id, name, handle, platform, profile_url, youtube_video_id, video_ref, message, is_mega, paid_cents, saved_with_sec, claimed_at_ms)
         SELECT ?2, ?3, ?4, ?5, ?6, ?7, ?12, ?8, ?9, ?10, remaining_sec_snapshot, ?11 FROM battle_events WHERE id = ?1`,
      )
      .bind(
        evId,
        saviorId,
        input.name,
        input.handle,
        input.platform,
        input.profileUrl,
        input.videoRef?.startsWith("youtube:") ? input.videoRef.slice(8) : null,
        input.message,
        input.kind === "mega" ? 1 : 0,
        amountCents,
        now,
        input.videoRef,
      ),
    db
      .prepare(
        `UPDATE site_state SET
           expires_at_ms       = ?2 + ${CLOCK_DURATION_MS},
           current_savior_id   = ?3,
           total_saves         = total_saves + 1,
           total_pool_cents    = total_pool_cents + ?4,
           closest_save_handle = CASE WHEN closest_save_sec IS NULL
                                        OR (SELECT remaining_sec_snapshot FROM battle_events WHERE id = ?1) < closest_save_sec
                                      THEN ?5 ELSE closest_save_handle END,
           closest_save_sec    = CASE WHEN closest_save_sec IS NULL
                                        OR (SELECT remaining_sec_snapshot FROM battle_events WHERE id = ?1) < closest_save_sec
                                      THEN (SELECT remaining_sec_snapshot FROM battle_events WHERE id = ?1)
                                      ELSE closest_save_sec END,
           updated_at_ms       = ?2
         WHERE id = 1 AND ${exists}`,
      )
      .bind(evId, now, saviorId, amountCents, input.handle),
    db.prepare("SELECT remaining_sec_snapshot FROM battle_events WHERE id = ?1").bind(evId),
    db.prepare("SELECT id FROM battle_events WHERE payment_id = ?1").bind(paymentId),
  ]);
  return finish(results, saviorId);
}

export async function applySabotagePayment(
  db: D1Database,
  input: SabotageInput,
  paymentId: string,
  amountCents: number,
  now = Date.now(),
): Promise<ApplyResult> {
  const evId = crypto.randomUUID();
  const results = await db.batch<Row>([
    ...lockStatements(db, now),
    db
      .prepare(
        `INSERT OR IGNORE INTO battle_events
           (id, payment_id, event_type, actor_name, actor_handle, platform, message, amount_cents, remaining_sec_snapshot, created_at_ms)
         SELECT ?1, ?2, 'sabotage', ?3, ?4, ?5, ?6, ?7, MAX(0, CAST((expires_at_ms - ?8) / 1000 AS INTEGER)), ?8
           FROM site_state WHERE id = 1 AND is_locked = 0 AND paused_remaining_ms IS NULL AND expires_at_ms > ?8`,
      )
      .bind(evId, paymentId, input.name, input.handle, input.platform, input.message, amountCents, now),
    // 10-second panic floor: only cut when > 10s remain, never below now + 10s.
    db
      .prepare(
        `UPDATE site_state SET
           expires_at_ms   = CASE WHEN expires_at_ms - ?2 > ${PANIC_FLOOR_MS}
                                  THEN MAX(expires_at_ms - ${SABOTAGE_MS}, ?2 + ${PANIC_FLOOR_MS})
                                  ELSE expires_at_ms END,
           total_sabotages  = total_sabotages + 1,
           total_pool_cents = total_pool_cents + ?3,
           updated_at_ms    = ?2
         WHERE id = 1 AND EXISTS (SELECT 1 FROM battle_events WHERE id = ?1)`,
      )
      .bind(evId, now, amountCents),
    db.prepare("SELECT remaining_sec_snapshot FROM battle_events WHERE id = ?1").bind(evId),
    db.prepare("SELECT id FROM battle_events WHERE payment_id = ?1").bind(paymentId),
  ]);
  return finish(results);
}

/* ────────────────────────── clicks, reactions, pages ────────────────────────── */

/** Atomically counts an outbound click and returns the creator URL (null if unknown/hidden). */
export async function incrementClicks(db: D1Database, saviorId: string, now = Date.now()): Promise<string | null> {
  const [upd] = await db.batch<Row>([
    db.prepare("UPDATE saviors SET clicks = clicks + 1 WHERE id = ?1 AND is_hidden = 0 RETURNING profile_url").bind(saviorId),
    db
      .prepare(
        "UPDATE site_state SET total_clicks = total_clicks + 1, updated_at_ms = ?2 WHERE id = 1 AND EXISTS (SELECT 1 FROM saviors WHERE id = ?1 AND is_hidden = 0)",
      )
      .bind(saviorId, now),
  ]);
  const url = upd.results[0]?.profile_url;
  return typeof url === "string" ? url : null;
}

/** Adds batched reaction counts in one write. */
export async function addReactions(db: D1Database, counts: Record<string, number>): Promise<void> {
  const parts: string[] = [];
  const binds: number[] = [];
  REACTIONS.forEach((e) => {
    const n = Math.max(0, Math.floor(counts[e] ?? 0));
    if (!n) return;
    binds.push(n);
    parts.push(`'$."${e}"', COALESCE(json_extract(reactions_json, '$."${e}"'), 0) + ?${binds.length}`);
  });
  if (!parts.length) return;
  await db
    .prepare(`UPDATE site_state SET reactions_json = json_set(reactions_json, ${parts.join(", ")}) WHERE id = 1`)
    .bind(...binds)
    .run();
}

export async function getSavior(
  db: D1Database,
  id: string,
): Promise<{ savior: Savior; isCurrent: boolean; expiresAtMs: number; locked: boolean; saviorNumber: number | null } | null> {
  const [s, st, n] = await db.batch<Row>([
    db.prepare(`SELECT ${SAVIOR_COLS} FROM saviors WHERE id = ?1 AND is_hidden = 0`).bind(id),
    db.prepare("SELECT current_savior_id, expires_at_ms, is_locked FROM site_state WHERE id = 1"),
    // "Savior #N", shown for pioneers. The LIMIT caps the count at 100 index entries for anyone.
    db
      .prepare(
        `SELECT COUNT(*) + 1 AS n FROM
           (SELECT 1 FROM saviors WHERE claimed_at_ms < (SELECT claimed_at_ms FROM saviors WHERE id = ?1) LIMIT ${PIONEER_LIMIT})`,
      )
      .bind(id),
  ]);
  const row = s.results[0];
  if (!row) return null;
  const state = st.results[0] ?? {};
  const savior = toSavior(row);
  return {
    saviorNumber: savior.is_pioneer && n.results[0] ? num(n.results[0].n) : null,
    savior,
    isCurrent: state.current_savior_id === id,
    expiresAtMs: num(state.expires_at_ms),
    locked: num(state.is_locked) === 1,
  };
}

export async function listSitemapSaviors(db: D1Database): Promise<{ id: string; lastmod: number }[]> {
  const { results } = await db
    .prepare(
      "SELECT id, COALESCE(dethroned_at_ms, claimed_at_ms) AS lastmod FROM saviors WHERE is_hidden = 0 ORDER BY claimed_at_ms DESC LIMIT 45000",
    )
    .all<Row>();
  return results.map((r) => ({ id: str(r.id), lastmod: num(r.lastmod) }));
}

/** Launch-list size. Falls back to 0 if the table doesn't exist yet (migration 0004 not run). */
export async function countWaitlist(db: D1Database): Promise<number> {
  try {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM waitlist").first<{ n: number }>();
    return Number(r?.n ?? 0);
  } catch {
    return 0;
  }
}
