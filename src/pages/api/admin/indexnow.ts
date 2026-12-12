import type { APIRoute } from "astro";
import { adminSecret, isAdmin, sameOrigin } from "@/lib/admin";
import { getConfig, json } from "@/lib/config";
import { sitemapUrls, submitIndexNow } from "@/lib/indexnow";

/**
 * Submits every URL in /sitemap.xml to IndexNow (Bing, Yandex, Seznam, Naver, Yep, ...).
 * From the admin page's button (form post, answers with a redirect), or:
 *   curl -X POST https://dontletitdie.online/api/admin/indexnow -H "Authorization: Bearer $SECRET"
 */
export const POST: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  const isForm = (request.headers.get("content-type") ?? "").includes("form");
  const reply = (status: number, msg: string, q: string) =>
    isForm
      ? new Response(null, { status: 303, headers: { Location: `/admin/moderation${q}`, "Cache-Control": "no-store" } })
      : json(status < 400 ? { ok: true, message: msg } : { error: msg }, { status });

  if (!(await isAdmin(request, adminSecret(locals)))) return reply(401, "Not signed in.", "?error=auth");
  if (!sameOrigin(request)) return reply(403, "Cross-site request refused.", "?error=origin");
  try {
    const urls = await sitemapUrls(cfg.appUrl);
    const r = await submitIndexNow(cfg.appUrl, urls);
    console.log("[indexnow] admin submit", r);
    if (!r.ok) return reply(502, `IndexNow answered ${r.status}.`, `?error=indexnow&code=${r.status}`);
    return reply(200, `Submitted ${r.count} URLs.`, `?done=indexnow:${r.count}`);
  } catch (err) {
    console.error("[indexnow]", err);
    return reply(502, "Couldn't read the sitemap or reach IndexNow.", "?error=indexnow");
  }
};
