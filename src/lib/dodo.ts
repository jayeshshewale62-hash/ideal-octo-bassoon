import type { AppConfig } from "./config";
import type { CheckoutKind } from "./types";

const BASE_URL = {
  test_mode: "https://test.dodopayments.com",
  live_mode: "https://live.dodopayments.com",
} as const;

export function kindForProductId(cfg: AppConfig, productId: string | undefined | null): CheckoutKind | null {
  if (!productId) return null;
  const p = cfg.dodo.products;
  if (productId === p.save) return "save";
  if (productId === p.mega) return "mega";
  if (productId === p.sabotage) return "sabotage";
  return null;
}

/**
 * Creates a hosted Dodo Payments checkout session (cards, Apple Pay, Google Pay; Dodo is the
 * Merchant of Record and handles global VAT / sales tax). Metadata values must be strings.
 */
export class DodoError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super(`Dodo request failed (${status}): ${detail}`);
  }
}

/**
 * Settings that make a $1–$10 impulse buy faster: straight back to the clock after paying (no
 * receipt page), dark theme to match the site, no discount-code box, and a back button to the
 * site. Sent as extras: if Dodo ever refuses them, the session is created without them.
 */
function fastCheckoutExtras(cancelUrl: string) {
  return {
    cancel_url: cancelUrl,
    feature_flags: { redirect_immediately: true, allow_discount_code: false },
    customization: { theme: "dark" },
  };
}

export async function createCheckoutSession(
  cfg: AppConfig,
  opts: { kind: CheckoutKind; returnUrl: string; cancelUrl?: string; metadata: Record<string, string> },
): Promise<{ checkoutUrl: string }> {
  const base = {
    product_cart: [{ product_id: cfg.dodo.products[opts.kind], quantity: 1 }],
    return_url: opts.returnUrl,
    metadata: opts.metadata,
  };
  const post = (body: object) =>
    fetch(`${BASE_URL[cfg.dodo.environment]}/checkouts`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.dodo.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  let res = await post(opts.cancelUrl ? { ...base, ...fastCheckoutExtras(opts.cancelUrl) } : base);
  // A request-shape refusal: retry once with the plain request, so a purchase never fails over extras.
  if (opts.cancelUrl && (res.status === 400 || res.status === 422)) {
    console.warn("[checkout] Dodo refused the fast-checkout settings; retrying without them:", res.status);
    res = await post(base);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let detail = text.slice(0, 200);
    try {
      const j = JSON.parse(text) as { message?: string; code?: string; error?: string };
      detail = [j.code, j.message || j.error].filter(Boolean).join(": ") || detail;
    } catch {}
    throw new DodoError(res.status, detail.replace(/\s+/g, " ").trim());
  }
  const data = (await res.json()) as { checkout_url?: string; payment_link?: string };
  const checkoutUrl = data.checkout_url || data.payment_link;
  if (!checkoutUrl) throw new Error("Dodo response missing checkout_url");
  return { checkoutUrl };
}

export type DodoRefundStatus = "succeeded" | "failed" | "pending" | "review";

/**
 * Full refund of a payment (POST /refunds with no `items` refunds everything). The idempotency
 * key is derived from the payment, so a retried webhook can never refund the same payment twice.
 */
export async function createRefund(
  cfg: AppConfig,
  opts: { paymentId: string; reason: string; metadata?: Record<string, string> },
): Promise<{ refundId: string; status: DodoRefundStatus }> {
  const res = await fetch(`${BASE_URL[cfg.dodo.environment]}/refunds`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.dodo.apiKey}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `dlid-refund-${opts.paymentId}`,
    },
    body: JSON.stringify({ payment_id: opts.paymentId, reason: opts.reason, metadata: opts.metadata ?? {} }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let detail = text.slice(0, 200);
    try {
      const j = JSON.parse(text) as { message?: string; code?: string; error?: string };
      detail = [j.code, j.message || j.error].filter(Boolean).join(": ") || detail;
    } catch {}
    throw new DodoError(res.status, detail.replace(/\s+/g, " ").trim());
  }
  const data = (await res.json()) as { refund_id?: string; status?: DodoRefundStatus };
  return { refundId: data.refund_id ?? "", status: data.status ?? "pending" };
}
