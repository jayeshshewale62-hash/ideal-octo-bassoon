import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { applySabotagePayment, applySavePayment } from "@/lib/db";
import { kindForProductId } from "@/lib/dodo";
import { PRICES_CENTS, type CheckoutKind } from "@/lib/types";
import { validateCheckout, type SabotageInput, type SaveInput } from "@/lib/validate";
import { parseRef, videoPageUrl } from "@/lib/video";
import { verifyStandardWebhook, WebhookVerificationError } from "@/lib/webhook";

interface DodoWebhook {
  type?: string;
  data?: {
    payment_id?: string;
    metadata?: Record<string, unknown>;
    product_cart?: { product_id?: string; quantity?: number }[] | null;
  };
}

/** Rebuilds the video link from checkout metadata so it goes through the same validation. */
function videoUrlFromMeta(meta: Record<string, unknown>): string {
  const video = parseRef(meta.video_ref);
  if (video) return videoPageUrl(video);
  // Checkouts started before video_ref existed.
  if (typeof meta.youtube_video_id === "string" && meta.youtube_video_id) return `https://www.youtube.com/watch?v=${meta.youtube_video_id}`;
  return "";
}

/**
 * https://dontletitdie.online/api/webhooks/dodo — the ONLY place the clock is mutated.
 * Standard Webhooks HMAC-SHA256 (Web Crypto) + 5-minute replay window, then one atomic,
 * idempotent D1 batch.
 */
export const POST: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  if (cfg.demo) return json({ error: "demo mode" }, { status: 503 });

  const raw = await request.text();
  try {
    await verifyStandardWebhook(raw, request.headers, cfg.dodo.webhookSecret);
  } catch (err) {
    console.warn("[webhook] rejected:", err instanceof WebhookVerificationError ? err.message : "verification error");
    return json({ error: "invalid signature" }, { status: 401 });
  }

  let event: DodoWebhook;
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "bad json" }, { status: 400 });
  }
  if (event.type !== "payment.succeeded") return json({ ok: true, ignored: event.type ?? "unknown" });

  const data = event.data ?? {};
  const paymentId = typeof data.payment_id === "string" ? data.payment_id.slice(0, 200) : "";
  if (!paymentId) return json({ error: "missing payment_id" }, { status: 400 });

  const meta = data.metadata ?? {};
  // The purchased product is the source of truth for what was paid for.
  const kind: CheckoutKind | null = kindForProductId(cfg, data.product_cart?.[0]?.product_id) ?? (meta.kind as CheckoutKind) ?? null;

  const parsed = validateCheckout({
    kind,
    name: meta.name,
    handle: meta.handle,
    platform: meta.platform,
    message: meta.message,
    profileUrl: meta.profile_url,
    videoUrl: videoUrlFromMeta(meta),
  });
  if (!parsed.ok) {
    console.error("[webhook] invalid metadata — refund manually:", paymentId, parsed.error);
    return json({ ok: false, error: "invalid metadata" }); // 200: stop retries
  }

  try {
    const input = parsed.data;
    const result =
      input.kind === "sabotage"
        ? await applySabotagePayment(cfg.db!, input as SabotageInput, paymentId, PRICES_CENTS.sabotage)
        : await applySavePayment(cfg.db!, input as SaveInput, paymentId, PRICES_CENTS[input.kind]);
    if (result.status === "locked") console.warn("[webhook] payment after lock — refund manually:", paymentId);
    return json({ ok: true, ...result });
  } catch (err) {
    console.error("[webhook] apply failed", paymentId, err);
    return json({ error: "apply failed" }, { status: 500 }); // Dodo retries; idempotent on payment_id
  }
};
