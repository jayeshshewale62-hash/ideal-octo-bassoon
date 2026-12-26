import { getPosts } from "./blog";
import { submitIndexNow } from "./indexnow";

const RECENT_MS = 30 * 24 * 3600 * 1000; // only posts published in the last 30 days are checked
const RETRY_MS = 3600 * 1000; // a failed submission is retried at most once an hour

/**
 * Sends blog posts that haven't been submitted yet to IndexNow (Bing, Yandex, Seznam, Naver, Yep…), so a
 * new post reaches Bing, and through it ChatGPT search and Copilot, within minutes of going live.
 * Called by the every-minute cron tick; does nothing (no network call) when there is nothing new.
 * Needs the indexnow_log table (migrations/0012_indexnow_log.sql).
 */
export async function submitNewBlogPosts(db: D1Database, appUrl: string, now = Date.now()) {
  const posts = (await getPosts(now)).filter((p) => now - p.data.published.getTime() < RECENT_MS);
  if (!posts.length) return null;
  const urls = posts.map((p) => `${appUrl}/blog/${p.id}`);

  const { results } = await db
    .prepare(`SELECT url, ok, attempted_at_ms FROM indexnow_log WHERE url IN (${urls.map(() => "?").join(",")})`)
    .bind(...urls)
    .all<{ url: string; ok: number; attempted_at_ms: number }>();
  const seen = new Map(results.map((r) => [r.url, r]));
  const pending = urls.filter((u) => {
    const r = seen.get(u);
    return !r || (!r.ok && now - r.attempted_at_ms > RETRY_MS);
  });
  if (!pending.length) return null;

  // The blog index changes whenever a post is added, so it goes along with the new posts.
  const r = await submitIndexNow(appUrl, [...pending, `${appUrl}/blog`]);
  if (r.count === 0) return null; // e.g. a localhost URL: nothing was sent
  await db.batch(
    pending.map((u) =>
      db
        .prepare("INSERT OR REPLACE INTO indexnow_log (url, ok, status, attempted_at_ms) VALUES (?1, ?2, ?3, ?4)")
        .bind(u, r.ok ? 1 : 0, r.status, now),
    ),
  );
  return { submitted: pending, ok: r.ok, status: r.status };
}
