import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { getSnapshot } from "@/lib/db";
import { buildDemoSnapshot } from "@/lib/demo";
import { edgeCache, waitUntil } from "@/lib/http";

const CACHE_CONTROL = "public, max-age=1";

/**
 * Live state for polling clients. 1-second edge micro-cache per Cloudflare colo, plus an
 * isolate memo in db.ts, so thousands of watchers cost ~1 D1 row read per colo per second.
 * `?fresh=1` bypasses the cache (used once after returning from checkout).
 */
export const GET: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  if (cfg.demo) return json(buildDemoSnapshot(Date.now()), { cache: "no-store" });

  const url = new URL(request.url);
  const cache = edgeCache(locals);
  const key = new Request(`${url.origin}/api/state`, { method: "GET" });
  const fresh = url.searchParams.has("fresh");

  if (cache && !fresh) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }

  try {
    const snap = await getSnapshot(cfg.db!, Date.now(), cfg.waitlistGoal);
    const res = json(snap, { cache: CACHE_CONTROL });
    if (cache) waitUntil(locals, cache.put(key, res.clone()));
    return res;
  } catch (err) {
    console.error("[state]", err);
    return json({ error: "Clock unavailable" }, { status: 503 });
  }
};
