import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { claimCooldown, cooldownKeys, cooldownSeconds, releaseCooldown } from "@/lib/cooldown";
import { newCheckoutRef } from "@/lib/refunds";
import { createCheckoutSession, DodoError } from "@/lib/dodo";
import { advanceSeason } from "@/lib/db";
import { formatDuration } from "@/lib/format";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { moderateLinks, moderateText } from "@/lib/moderation";
import { validateCheckout } from "@/lib/validate";
import { VIA_RE } from "@/lib/referral";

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

  // Listing Moderation Policy (/moderation): the buyer must accept it, and every submission is
  // checked (link allowlist, no shorteners, prohibited terms, no links in text) before any payment.
  if (body.agreePolicy !== true) {
    return json(
      { error: "Please tick the box to agree to the Listing Moderation Policy.", field: "agreePolicy" },
      { status: 400 },
    );
  }
  const links = moderateLinks(body);
  if (!links.ok) return json({ error: links.error, field: links.field, policy: links.reason }, { status: 400 });

  const parsed = validateCheckout(body);
  if (!parsed.ok) return json({ error: parsed.error, field: parsed.field }, { status: 422 });
  const input = parsed.data;

  const text = moderateText(input, input.kind);
  if (!text.ok) return json({ error: text.error, field: text.field, policy: text.reason }, { status: 400 });

  // Never take money for a clock that can't take it: season over, paused, or (for a sabotage)
  // a season still waiting for its first save.
  const now = Date.now();
  await advanceSeason(cfg.db!, now);
  const state = await cfg.db!
    .prepare("SELECT expires_at_ms, is_locked, paused_remaining_ms, season, season_started_at_ms, next_season_at_ms FROM site_state WHERE id = 1")
    .first<{
      expires_at_ms: number;
      is_locked: number;
      paused_remaining_ms: number | null;
      season: number;
      season_started_at_ms: number | null;
      next_season_at_ms: number | null;
    }>();
  if (!state) return json({ error: "Clock unavailable. Try again." }, { status: 503 });
  if (state.paused_remaining_ms != null) {
    return json({ error: "The clock hasn't started yet. Check back soon!" }, { status: 409 });
  }
  const season = state.season || 1;
  if (state.is_locked === 1 || (state.season_started_at_ms != null && state.expires_at_ms <= now)) {
    const wait = state.next_season_at_ms ? Math.max(60, Math.ceil((state.next_season_at_ms - now) / 1000)) : null;
    return json(
      { error: `Season ${season} is over. ${wait ? `Season ${season + 1} opens in ${formatDuration(wait)}.` : `Season ${season + 1} opens soon.`}` },
      { status: 409 },
    );
  }
  if (input.kind === "sabotage" && state.season_started_at_ms == null) {
    return json(
      { error: `Season ${season} hasn't started yet: it starts with the first save. Nothing to sabotage!` },
      { status: 409 },
    );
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
    if (input.videoRef) metadata.video_ref = input.videoRef;
  }

  // Random id for this checkout, also in the return URL: lets the buyer's page learn whether the
  // payment was refunded (/api/payment-status) and de-duplicates the analytics purchase event.
  const ref = newCheckoutRef();
  metadata.ref = ref;

  // The savior whose share link brought this buyer here (lib/referral.ts): credited on a save.
  if (input.kind !== "sabotage" && typeof body.via === "string" && VIA_RE.test(body.via)) metadata.via = body.via;

  // Links the spotlight to this browser's push subscription (dethroned / sabotaged alerts).
  if (typeof body.pushId === "string" && /^[0-9a-f]{32}$/.test(body.pushId)) metadata.push_id = body.pushId;

  // Per-user sabotage cooldown, checked and claimed BEFORE any checkout session exists, so a user
  // on cooldown is never charged. Claimed last, after every other check, so a rejected request
  // never starts one.
  const env = (locals.runtime?.env ?? {}) as Env;
  const cooldown = cooldownSeconds(env);
  let claim: { keys: string[]; previous: Map<string, number | null>; at: number } | null = null;
  if (input.kind === "sabotage") {
    const keys = await cooldownKeys((env.COOLDOWN_SALT || "").trim() || cfg.dodo.webhookSecret, clientIp(request), body.clientId);
    const at = Date.now();
    const r = await claimCooldown(cfg.db!, keys, cooldown, at);
    if (!r.ok) {
      return json(
        { error: "Sabotage cooldown active", retryAfterSeconds: r.retryAfterSeconds },
        { status: 429, headers: { "Retry-After": String(r.retryAfterSeconds) } },
      );
    }
    claim = { keys, previous: r.previous, at };
    // The webhook moves the cooldown to the moment the sabotage is actually applied.
    metadata.cd_keys = keys.join(",");
  }

  const ret =
    input.kind === "sabotage"
      ? `${cfg.appUrl}/?sabotaged=1&h=${encodeURIComponent(input.handle)}&r=${ref}`
      : `${cfg.appUrl}/?saved=1&h=${encodeURIComponent(input.handle)}&k=${input.kind}&r=${ref}`;

  try {
    const { checkoutUrl } = await createCheckoutSession(cfg, { kind: input.kind, returnUrl: ret, cancelUrl: `${cfg.appUrl}/`, metadata });
    // `mode` lets the page open Dodo's overlay checkout for the right environment.
    const mode = cfg.dodo.environment === "live_mode" ? "live" : "test";
    return json(claim ? { url: checkoutUrl, ref, mode, cooldownSeconds: cooldown } : { url: checkoutUrl, ref, mode });
  } catch (err) {
    console.error("[checkout]", err);
    // No session, no charge: don't leave the user on a cooldown for a sabotage that can't happen.
    if (claim) await releaseCooldown(cfg.db!, claim.previous, claim.at).catch((e) => console.error("[checkout] release", e));
    // Visitors get a plain message. The short reference (provider status + mode, never the
    // provider's text or our key) lets the owner tell a bad key (401), an account that isn't
    // live yet (403) or a wrong product ID (404/422) apart from a screenshot.
    // Not 502/504: Cloudflare replaces those bodies with its own HTML error page.
    const code =
      err instanceof DodoError
        ? `P${err.status}${cfg.dodo.environment === "live_mode" ? "L" : "T"}`
        : "PNET";
    // Keep the provider's reason for the owner (D1 payment_errors; never the key or customer data).
    if (cfg.db) {
      const detail = (err instanceof DodoError ? err.detail : err instanceof Error ? err.message : String(err)).slice(0, 300);
      await cfg.db
        .prepare("INSERT INTO payment_errors (at_ms, kind, mode, status, detail) VALUES (?1, ?2, ?3, ?4, ?5)")
        .bind(Date.now(), input.kind, cfg.dodo.environment, err instanceof DodoError ? err.status : 0, detail)
        .run()
        .catch((e) => console.error("[checkout] payment_errors", e));
    }
    return json(
      { error: `Payments are temporarily unavailable. Please try again later. (ref ${code})` },
      { status: 500 },
    );
  }
};
