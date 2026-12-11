import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { ALERTS_TOPIC, parseSubscription, saveSubscription, vapidFromEnv } from "@/lib/push";
import { clientIp, rateLimit } from "@/lib/ratelimit";

/**
 * Saves a browser's push subscription.
 * Body: { subscription: PushSubscriptionJSON, alerts: boolean }
 *   alerts: true  → clock alerts (launch, under 5 / 2 minutes, death)
 *   alerts: false → only alerts about this browser's own spotlight (sent with a checkout)
 * Returns { ok, id }: the id is passed with a checkout to link the spotlight to this browser.
 */
export const POST: APIRoute = async ({ locals, request }) => {
  const env = (locals.runtime?.env ?? {}) as Env;
  const cfg = getConfig(locals);
  if (!vapidFromEnv(env) || !cfg.db) return json({ error: "Notifications aren't available right now." }, { status: 503 });
  if (!rateLimit(`push:${clientIp(request)}`, 10, 10 * 60_000))
    return json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });

  let body: { subscription?: unknown; alerts?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request." }, { status: 400 });
  }
  const sub = parseSubscription(body.subscription, env.PUSH_ALLOW_LOCAL_ENDPOINTS === "true");
  if (!sub) return json({ error: "This browser's push subscription isn't supported." }, { status: 422 });
  try {
    const id = await saveSubscription(cfg.db, sub, body.alerts === false ? [] : [ALERTS_TOPIC]);
    return json({ ok: true, id });
  } catch (err) {
    console.error("[push] subscribe", err);
    return json({ error: "Couldn't turn on notifications. Please try again." }, { status: 500 });
  }
};
