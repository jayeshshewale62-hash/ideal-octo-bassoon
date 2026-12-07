import type { APIRoute } from "astro";
import { getConfig } from "@/lib/config";
import { incrementClicks } from "@/lib/db";
import { demoSavior } from "@/lib/demo";
import { sanitizeUrl } from "@/lib/validate";

function redirect(url: string) {
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" },
  });
}

/** Atomically counts the outbound click, then 302s to the creator's re-validated URL. */
export const GET: APIRoute = async ({ locals, params, request }) => {
  const cfg = getConfig(locals);
  const id = String(params.id ?? "");
  const home = new URL("/", request.url).toString();

  if (cfg.demo) return redirect(sanitizeUrl(demoSavior(id)?.profile_url) ?? home);
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) return redirect(home);

  try {
    const url = sanitizeUrl(await incrementClicks(cfg.db!, id));
    return redirect(url ?? home);
  } catch (err) {
    console.error("[go]", err);
    return redirect(home);
  }
};
