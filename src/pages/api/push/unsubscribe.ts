import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { removeSubscription } from "@/lib/push";
import { clientIp, rateLimit } from "@/lib/ratelimit";

/** Body: { endpoint }. Only someone holding the (unguessable) endpoint URL can remove it. */
export const POST: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  if (!cfg.db) return json({ ok: true });
  if (!rateLimit(`push:${clientIp(request)}`, 10, 10 * 60_000))
    return json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });
  let endpoint = "";
  try {
    const body = (await request.json()) as { endpoint?: unknown };
    endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
  } catch {}
  if (!endpoint || endpoint.length > 1000) return json({ error: "Bad request." }, { status: 400 });
  await removeSubscription(cfg.db, endpoint);
  return json({ ok: true });
};
