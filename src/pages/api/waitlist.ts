import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { countWaitlist } from "@/lib/db";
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
  if (!parsed.ok && !parsed.spam) return json({ error: parsed.error }, { status: 422 });
  const goal = cfg.waitlistGoal;
  if (!cfg.db) return json({ ok: true, demo: true, waitlistCount: 0, waitlistGoal: goal, position: null, alreadySubscribed: false });
  // Bots get a normal-looking answer, but nothing is saved.
  if (!parsed.ok)
    return json({ ok: true, waitlistCount: await countWaitlist(cfg.db), waitlistGoal: goal, position: null, alreadySubscribed: false });
  try {
    const r = await joinWaitlist(cfg.db, parsed.email, parsed.ref);
    return json({ ok: true, waitlistCount: r.count, waitlistGoal: goal, position: r.position, alreadySubscribed: r.alreadySubscribed });
  } catch (err) {
    console.error("[waitlist]", err);
    return json({ error: "Couldn't save that right now. Please try again." }, { status: 500 });
  }
};
