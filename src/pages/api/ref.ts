import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { VIA_RE } from "@/lib/referral";

/**
 * Counts a visit that arrived through a savior's share link (?via=). The browser sends it once
 * per savior (lib/referral.ts); per-IP limits keep one person from inflating a counter. One small
 * D1 write per counted visit.
 */
export const POST: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  if (cfg.demo) return json({ ok: true, demo: true });
  const ip = clientIp(request);
  if (!rateLimit(`ref:${ip}`, 5, 3600_000)) return json({ error: "rate limited" }, { status: 429 });

  let via = "";
  try {
    const text = await request.text();
    if (text.length > 200) throw new Error("too large");
    const body = JSON.parse(text) as { via?: unknown };
    via = typeof body?.via === "string" ? body.via.toLowerCase() : "";
  } catch {
    return json({ error: "bad request" }, { status: 400 });
  }
  if (!VIA_RE.test(via)) return json({ error: "bad request" }, { status: 400 });
  // Once per IP and savior for the life of this isolate.
  if (!rateLimit(`ref:${ip}:${via}`, 1, 24 * 3600_000)) return json({ ok: true, counted: false });

  try {
    const r = await cfg.db!.prepare("UPDATE saviors SET referred_visits = referred_visits + 1 WHERE id = ?1 AND is_hidden = 0").bind(via).run();
    return json({ ok: true, counted: (r.meta?.changes ?? 0) > 0 });
  } catch (err) {
    console.error("[ref]", err);
    return json({ error: "failed" }, { status: 500 });
  }
};
