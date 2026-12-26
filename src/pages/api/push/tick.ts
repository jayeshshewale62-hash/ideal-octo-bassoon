import type { APIRoute } from "astro";
import { safeEqual } from "@/lib/admin";
import { submitNewBlogPosts } from "@/lib/blog-indexnow";
import { getConfig, json } from "@/lib/config";
import { checkClock, countSubscriptions, drainJobs, vapidFromEnv } from "@/lib/push";

/**
 * Called every minute by the push cron Worker (workers/push-cron) with
 * `Authorization: Bearer <PUSH_CRON_SECRET>`. Queues any alert that is due, then sends one batch.
 * Returns { more: true } while queued pushes remain, and the Worker calls again. Also sends new blog
 * posts to IndexNow (lib/blog-indexnow.ts).
 */
export const POST: APIRoute = async ({ locals, request }) => {
  const env = (locals.runtime?.env ?? {}) as Env;
  const secret = (env.PUSH_CRON_SECRET ?? "").trim();
  const auth = request.headers.get("authorization") ?? "";
  if (secret.length < 24 || !auth.startsWith("Bearer ") || !(await safeEqual(auth.slice(7).trim(), secret)))
    return json({ error: "unauthorized" }, { status: 401 });

  const cfg = getConfig(locals);
  // New blog posts → IndexNow, once each (no network call when there's nothing new). Never blocks push.
  let indexnow: Awaited<ReturnType<typeof submitNewBlogPosts>> = null;
  if (cfg.db && !cfg.demo) {
    try {
      indexnow = await submitNewBlogPosts(cfg.db, cfg.appUrl);
      if (indexnow) console.log("[indexnow] new posts", JSON.stringify(indexnow));
    } catch (err) {
      console.error("[indexnow] new posts", err);
    }
  }
  const vapid = vapidFromEnv(env);
  if (!cfg.db || !vapid) return json({ error: "push not configured" }, { status: 503 });

  const now = Date.now();
  const queued = await checkClock(cfg.db, now);
  const { sent, more } = await drainJobs(cfg.db, vapid, undefined, now);
  const subscribers = await countSubscriptions(cfg.db);
  return json({ ok: true, queued, sent, more, subscribers, indexnow });
};
