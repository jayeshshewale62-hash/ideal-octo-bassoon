import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { joinWaitlist, parseWaitlist } from "@/lib/waitlist";

export const POST: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  if (!rateLimit(`waitlist:${clientIp(request)}`, 5, 10 * 60_000))
    return json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request." }, { status: 400 });
  }
  const parsed = parseWaitlist(body);
  if (!parsed.ok) {
    if (parsed.spam) return json({ ok: true });
    return json({ error: parsed.error }, { status: 422 });
  }
  if (!cfg.db) return json({ ok: true, demo: true });
  try {
    await joinWaitlist(cfg.db, parsed.email, parsed.ref);
  } catch (err) {
    console.error("[waitlist]", err);
    return json({ error: "Couldn't save that right now. Please try again." }, { status: 500 });
  }
  return json({ ok: true });
};
