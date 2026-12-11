import type { APIRoute } from "astro";
import { safeEqual } from "@/lib/admin";
import { getConfig, json } from "@/lib/config";
import { checkClock, countSubscriptions, drainJobs, vapidFromEnv } from "@/lib/push";

/**
 * Called every minute by the push cron Worker (workers/push-cron) with
 * `Authorization: Bearer <PUSH_CRON_SECRET>`. Queues any alert that is due, then sends one batch.
 * Returns { more: true } while queued pushes remain, and the Worker calls again.
 */
export const POST: APIRoute = async ({ locals, request }) => {
  const env = (locals.runtime?.env ?? {}) as Env;
  const secret = (env.PUSH_CRON_SECRET ?? "").trim();
  const auth = request.headers.get("authorization") ?? "";
  if (secret.length < 24 || !auth.startsWith("Bearer ") || !(await safeEqual(auth.slice(7).trim(), secret)))
    return json({ error: "unauthorized" }, { status: 401 });

  const cfg = getConfig(locals);
  const vapid = vapidFromEnv(env);
  if (!cfg.db || !vapid) return json({ error: "push not configured" }, { status: 503 });

  const now = Date.now();
  const queued = await checkClock(cfg.db, now);
  const { sent, more } = await drainJobs(cfg.db, vapid, undefined, now);
  const subscribers = await countSubscriptions(cfg.db);
  return json({ ok: true, queued, sent, more, subscribers });
};
