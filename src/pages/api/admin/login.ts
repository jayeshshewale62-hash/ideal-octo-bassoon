import type { APIRoute } from "astro";
import { adminSecret, makeSessionCookie, safeEqual, sameOrigin } from "@/lib/admin";
import { clientIp, rateLimit } from "@/lib/ratelimit";

const back = (q: string, cookie?: string) =>
  new Response(null, {
    status: 303,
    headers: { Location: `/admin/moderation${q}`, "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) },
  });

export const POST: APIRoute = async ({ locals, request }) => {
  const secret = adminSecret(locals);
  if (!secret) return back("");
  if (!sameOrigin(request)) return back("?error=origin");
  if (!rateLimit(`admin-login:${clientIp(request)}`, 5, 15 * 60_000)) return back("?error=slow");
  const form = await request.formData().catch(() => null);
  const given = String(form?.get("secret") ?? "");
  if (!given || !(await safeEqual(given, secret))) return back("?error=wrong");
  return back("", await makeSessionCookie(secret));
};
