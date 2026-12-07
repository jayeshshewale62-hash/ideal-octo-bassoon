import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { addReactions } from "@/lib/db";
import { waitUntil } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { REACTIONS } from "@/lib/types";

/**
 * Crowd reactions. Counts are aggregated per isolate and written to D1 at most every
 * 5 seconds per isolate, keeping writes far below D1's free 100k rows/day.
 */
const buffer: Record<string, number> = {};
let lastFlush = 0;
const FLUSH_EVERY_MS = 5000;

export const POST: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  if (cfg.demo) return json({ ok: true, demo: true });
  if (!rateLimit(`react:${clientIp(request)}`, 12, 10_000)) return json({ error: "rate limited" }, { status: 429 });

  let counts: Record<string, unknown> = {};
  try {
    const body = (await request.json()) as { counts?: Record<string, unknown> };
    counts = body?.counts ?? {};
  } catch {
    return json({ error: "bad request" }, { status: 400 });
  }
  for (const e of REACTIONS) {
    const n = Math.min(25, Math.max(0, Math.floor(Number(counts[e]) || 0)));
    if (n) buffer[e] = (buffer[e] ?? 0) + n;
  }

  const now = Date.now();
  if (now - lastFlush >= FLUSH_EVERY_MS && Object.keys(buffer).length) {
    lastFlush = now;
    const batch = { ...buffer };
    for (const k of Object.keys(buffer)) delete buffer[k];
    waitUntil(
      locals,
      addReactions(cfg.db!, batch).catch((err) => {
        console.error("[react]", err);
        for (const [k, v] of Object.entries(batch)) buffer[k] = (buffer[k] ?? 0) + v;
      }),
    );
  }
  return json({ ok: true });
};
