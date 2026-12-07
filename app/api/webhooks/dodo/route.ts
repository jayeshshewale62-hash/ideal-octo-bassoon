import { env, isDemoMode } from "@/lib/config";
import { kindForProductId } from "@/lib/dodo";
import { getServiceClient } from "@/lib/supabase/server";
import { PRICES_CENTS, type CheckoutKind } from "@/lib/types";
import { validateCheckout } from "@/lib/validate";
import { verifyStandardWebhook, WebhookVerificationError } from "@/lib/webhook";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface DodoWebhook {
  type?: string;
  data?: {
    payment_id?: string;
    status?: string;
    metadata?: Record<string, unknown>;
    product_cart?: { product_id?: string; quantity?: number }[] | null;
  };
}

/**
 * The ONLY place the clock / spotlight is ever mutated.
 * Verifies the Standard Webhooks signature + 5-minute replay window,
 * then applies the payment atomically (idempotent on payment_id).
 */
export async function POST(req: Request) {
  if (isDemoMode()) return Response.json({ error: "demo mode" }, { status: 503 });

  const raw = await req.text();
  try {
    verifyStandardWebhook(raw, req.headers, env.dodoWebhookSecret!);
  } catch (err) {
    const msg = err instanceof WebhookVerificationError ? err.message : "verification error";
    console.warn("[webhook] rejected:", msg);
    return Response.json({ error: "invalid signature" }, { status: 401 });
  }

  let event: DodoWebhook;
  try {
    event = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad json" }, { status: 400 });
  }

  if (event.type !== "payment.succeeded") {
    return Response.json({ ok: true, ignored: event.type ?? "unknown" });
  }

  const data = event.data ?? {};
  const paymentId = typeof data.payment_id === "string" ? data.payment_id : "";
  if (!paymentId) return Response.json({ error: "missing payment_id" }, { status: 400 });

  const meta = (data.metadata ?? {}) as Record<string, unknown>;
  // The purchased product is the source of truth for what was paid for.
  const productKind = kindForProductId(data.product_cart?.[0]?.product_id);
  const kind: CheckoutKind | null = productKind ?? (meta.kind as CheckoutKind) ?? null;

  // Re-validate everything; metadata is server-written but defence in depth costs nothing.
  const parsed = validateCheckout({
    kind,
    name: meta.name,
    handle: meta.handle,
    platform: meta.platform,
    message: meta.message,
    profileUrl: meta.profile_url,
    youtubeUrl: meta.youtube_video_id ? `https://www.youtube.com/watch?v=${meta.youtube_video_id}` : "",
  });
  if (!parsed.ok) {
    // Acknowledge so the provider stops retrying; log for manual review / refund.
    console.error("[webhook] invalid metadata for", paymentId, parsed.error);
    return Response.json({ ok: false, error: "invalid metadata" });
  }

  const input = parsed.data;
  const db = getServiceClient();
  const result =
    input.kind === "sabotage"
      ? await db.rpc("apply_sabotage_payment", {
          p_payment_id: paymentId,
          p_name: input.name,
          p_handle: input.handle,
          p_platform: input.platform,
          p_message: input.message,
          p_amount_cents: PRICES_CENTS.sabotage,
        })
      : await db.rpc("apply_save_payment", {
          p_payment_id: paymentId,
          p_is_mega: input.kind === "mega",
          p_name: input.name,
          p_handle: input.handle,
          p_platform: input.platform,
          p_profile_url: input.profileUrl,
          p_youtube_video_id: input.youtubeVideoId ?? "",
          p_message: input.message,
          p_amount_cents: PRICES_CENTS[input.kind],
        });

  if (result.error) {
    console.error("[webhook] rpc failed", paymentId, result.error);
    // 500 → Dodo retries; idempotency guarantees no double-apply.
    return Response.json({ error: "apply failed" }, { status: 500 });
  }

  const status = (result.data as { status?: string } | null)?.status;
  if (status === "locked") console.warn("[webhook] payment arrived after lock — refund manually:", paymentId);
  return Response.json({ ok: true, status });
}
