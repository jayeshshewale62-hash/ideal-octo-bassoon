import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { createCheckoutSession, DodoError } from "@/lib/dodo";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { validateCheckout } from "@/lib/validate";

export const POST: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  if (cfg.demo) return json({ error: "Payments are disabled in Demo Mode." }, { status: 400 });
  if (!rateLimit(`checkout:${clientIp(request)}`, 8, 60_000)) {
    return json({ error: "Slow down — too many checkout attempts. Try again in a minute." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 4000) throw new Error("too large");
    body = JSON.parse(text);
    if (!body || typeof body !== "object") throw new Error("bad body");
  } catch {
    return json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = validateCheckout(body);
  if (!parsed.ok) return json({ error: parsed.error, field: parsed.field }, { status: 422 });
  const input = parsed.data;

  // Never take money for a dead clock.
  const state = await cfg.db!.prepare("SELECT expires_at_ms, is_locked FROM site_state WHERE id = 1").first<{
    expires_at_ms: number;
    is_locked: number;
  }>();
  if (!state) return json({ error: "Clock unavailable. Try again." }, { status: 503 });
  if (state.is_locked === 1 || state.expires_at_ms <= Date.now()) {
    return json({ error: "The clock is dead. dontletitdie.online is locked forever." }, { status: 409 });
  }

  const metadata: Record<string, string> = {
    kind: input.kind,
    name: input.name,
    handle: input.handle,
    platform: input.platform,
    message: input.message,
  };
  if (input.kind !== "sabotage") {
    metadata.profile_url = input.profileUrl;
    if (input.youtubeVideoId) metadata.youtube_video_id = input.youtubeVideoId;
  }

  const ret =
    input.kind === "sabotage"
      ? `${cfg.appUrl}/?sabotaged=1&h=${encodeURIComponent(input.handle)}`
      : `${cfg.appUrl}/?saved=1&h=${encodeURIComponent(input.handle)}&k=${input.kind}`;

  try {
    const { checkoutUrl } = await createCheckoutSession(cfg, { kind: input.kind, returnUrl: ret, metadata });
    return json({ url: checkoutUrl });
  } catch (err) {
    console.error("[checkout]", err);
    // Show the provider's status and reason (never our key) so a misconfiguration is visible.
    // Not 502/504: Cloudflare replaces those bodies with its own HTML error page.
    const why =
      err instanceof DodoError
        ? ` (Dodo ${cfg.dodo.environment} ${err.status}${err.detail ? `: ${err.detail.slice(0, 160)}` : ""})`
        : err instanceof Error
          ? ` (${err.name}: ${err.message.slice(0, 120)})`
          : "";
    return json({ error: `Payment provider error. Try again in a moment.${why}` }, { status: 500 });
  }
};
