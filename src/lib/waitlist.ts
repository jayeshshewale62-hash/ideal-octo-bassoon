/** "Notify me when the clock starts" sign-ups. */
export const WAITLIST_MIN_FILL_MS = 1500;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type WaitlistResult = { ok: true; email: string; ref: string } | { ok: false; spam?: true; error?: string };

export function parseWaitlist(body: unknown, now = Date.now()): WaitlistResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  // Honeypot (hidden field people never see) and a minimum time on the page: answer like a success.
  if (typeof b.website === "string" && b.website.trim()) return { ok: false, spam: true };
  const started = Number(b.t);
  if (!Number.isFinite(started) || now - started < WAITLIST_MIN_FILL_MS) return { ok: false, spam: true };

  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 254);
  if (!EMAIL.test(email)) return { ok: false, error: "Please enter a valid email address." };
  const ref = String(b.ref ?? "").replace(/[^a-z0-9_-]/gi, "").slice(0, 32);
  return { ok: true, email, ref };
}

export interface JoinResult {
  /** Sign-ups in total, including this one. */
  count: number;
  /** This address's place in line (1 = first to sign up). */
  position: number;
  alreadySubscribed: boolean;
}

/** Saves the address (INSERT OR IGNORE: signing up twice keeps the first sign-up) in one round trip. */
export async function joinWaitlist(db: D1Database, email: string, ref: string, now = Date.now()): Promise<JoinResult> {
  const [ins, total, place] = await db.batch<{ email?: string; n?: number }>([
    db
      .prepare("INSERT OR IGNORE INTO waitlist (email, created_at_ms, ref) VALUES (?1, ?2, ?3) RETURNING email")
      .bind(email, now, ref),
    db.prepare("SELECT COUNT(*) AS n FROM waitlist"),
    db
      .prepare("SELECT COUNT(*) AS n FROM waitlist WHERE rowid <= (SELECT rowid FROM waitlist WHERE email = ?1)")
      .bind(email),
  ]);
  return {
    count: Number(total.results[0]?.n ?? 0),
    position: Number(place.results[0]?.n ?? 0),
    alreadySubscribed: ins.results.length === 0,
  };
}
