/** Community reports and admin hide/unhide for listings (saviors and battle-log entries). */

export const REPORT_REASONS = {
  spam: "Spam / Scam",
  nsfw: "NSFW / Adult",
  hate: "Hate / Harassment",
  link: "Broken / Prohibited link",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;
export type TargetType = "savior" | "event";

export function isReason(v: unknown): v is ReportReason {
  return typeof v === "string" && v in REPORT_REASONS;
}
export function isTargetType(v: unknown): v is TargetType {
  return v === "savior" || v === "event";
}
export function isId(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9-]{1,64}$/.test(v);
}

export interface TargetInfo {
  type: TargetType;
  id: string;
  name: string;
  handle: string;
  message: string;
  link: string | null;
  createdAtMs: number;
  hidden: boolean;
  kind: string;
}

type Row = Record<string, unknown>;

function toTarget(type: TargetType, r: Row): TargetInfo {
  return type === "savior"
    ? {
        type,
        id: String(r.id),
        name: String(r.name ?? ""),
        handle: String(r.handle ?? ""),
        message: String(r.message ?? ""),
        link: r.profile_url ? String(r.profile_url) : null,
        createdAtMs: Number(r.claimed_at_ms ?? 0),
        hidden: Number(r.is_hidden) === 1,
        kind: Number(r.is_mega) === 1 ? "mega savior" : "savior",
      }
    : {
        type,
        id: String(r.id),
        name: String(r.actor_name ?? ""),
        handle: String(r.actor_handle ?? ""),
        message: String(r.message ?? ""),
        link: null,
        createdAtMs: Number(r.created_at_ms ?? 0),
        hidden: Number(r.is_hidden) === 1,
        kind: String(r.event_type ?? "event").replace("_", " "),
      };
}

const SAVIOR_SQL = "SELECT id, name, handle, message, profile_url, claimed_at_ms, is_hidden, is_mega FROM saviors";
const EVENT_SQL = "SELECT id, actor_name, actor_handle, message, created_at_ms, is_hidden, event_type FROM battle_events";

export async function getTarget(db: D1Database, type: TargetType, id: string): Promise<TargetInfo | null> {
  const r = await db.prepare(`${type === "savior" ? SAVIOR_SQL : EVENT_SQL} WHERE id = ?1`).bind(id).first<Row>();
  return r ? toTarget(type, r) : null;
}

export async function createReport(db: D1Database, type: TargetType, id: string, reason: ReportReason, now = Date.now()) {
  await db
    .prepare("INSERT INTO moderation_reports (id, target_type, target_id, reason, created_at_ms) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(crypto.randomUUID(), type, id, reason, now)
    .run();
}

export async function countOpenReports(db: D1Database): Promise<number> {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM moderation_reports WHERE status = 'open'").first<{ n: number }>();
  return Number(r?.n ?? 0);
}

export interface OpenReportGroup {
  target: TargetInfo | null;
  type: TargetType;
  id: string;
  count: number;
  reasons: Partial<Record<ReportReason, number>>;
  firstAtMs: number;
}

/** Open reports, one entry per reported listing, oldest first (so the 24-hour window is easy to keep). */
export async function listOpenReports(db: D1Database): Promise<OpenReportGroup[]> {
  const { results } = await db
    .prepare(
      `SELECT target_type, target_id, reason, COUNT(*) AS n, MIN(created_at_ms) AS first_at
         FROM moderation_reports WHERE status = 'open'
        GROUP BY target_type, target_id, reason ORDER BY first_at ASC LIMIT 500`,
    )
    .all<Row>();
  const groups = new Map<string, OpenReportGroup>();
  for (const r of results) {
    const type = r.target_type as TargetType;
    const id = String(r.target_id);
    const key = `${type}:${id}`;
    const g = groups.get(key) ?? { target: null, type, id, count: 0, reasons: {}, firstAtMs: Number(r.first_at) };
    g.count += Number(r.n);
    g.reasons[r.reason as ReportReason] = Number(r.n);
    g.firstAtMs = Math.min(g.firstAtMs, Number(r.first_at));
    groups.set(key, g);
  }
  const list = [...groups.values()].sort((a, b) => a.firstAtMs - b.firstAtMs);
  await Promise.all(list.map(async (g) => (g.target = await getTarget(db, g.type, g.id))));
  return list;
}

export async function listRecent(db: D1Database, type: TargetType, limit = 30): Promise<TargetInfo[]> {
  const order = type === "savior" ? "claimed_at_ms" : "created_at_ms";
  const { results } = await db
    .prepare(`${type === "savior" ? SAVIOR_SQL : EVENT_SQL} ORDER BY ${order} DESC LIMIT ?1`)
    .bind(limit)
    .all<Row>();
  return results.map((r) => toTarget(type, r));
}

/**
 * Hides or unhides a listing. A save creates both a savior and a battle-log entry (same handle and
 * timestamp), so the pair is changed together. Open reports on either are marked actioned when hiding.
 * Bumps site_state.updated_at_ms so every server refreshes its cached homepage data right away.
 */
export async function setHidden(db: D1Database, type: TargetType, id: string, hidden: boolean, now = Date.now()) {
  const h = hidden ? 1 : 0;
  const stmts: D1PreparedStatement[] =
    type === "savior"
      ? [
          db.prepare(
            `UPDATE battle_events SET is_hidden = ?2
              WHERE event_type IN ('save', 'mega_save')
                AND (actor_handle, created_at_ms) = (SELECT handle, claimed_at_ms FROM saviors WHERE id = ?1)`,
          ).bind(id, h),
          db.prepare("UPDATE saviors SET is_hidden = ?2 WHERE id = ?1").bind(id, h),
        ]
      : [
          db.prepare(
            `UPDATE saviors SET is_hidden = ?2
              WHERE (handle, claimed_at_ms) = (SELECT actor_handle, created_at_ms FROM battle_events WHERE id = ?1 AND event_type IN ('save', 'mega_save'))`,
          ).bind(id, h),
          db.prepare("UPDATE battle_events SET is_hidden = ?2 WHERE id = ?1").bind(id, h),
        ];
  if (hidden) {
    stmts.push(
      db.prepare("UPDATE moderation_reports SET status = 'actioned' WHERE status = 'open' AND target_type = ?1 AND target_id = ?2").bind(type, id),
    );
  }
  stmts.push(db.prepare("UPDATE site_state SET updated_at_ms = MAX(updated_at_ms + 1, ?1) WHERE id = 1").bind(now));
  await db.batch(stmts);
}

export async function dismissReports(db: D1Database, type: TargetType, id: string) {
  await db
    .prepare("UPDATE moderation_reports SET status = 'dismissed' WHERE status = 'open' AND target_type = ?1 AND target_id = ?2")
    .bind(type, id)
    .run();
}
