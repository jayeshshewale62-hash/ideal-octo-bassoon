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
export async function createCheckoutSession(
  cfg: AppConfig,
  opts: { kind: CheckoutKind; returnUrl: string; metadata: Record<string, string> },
): Promise<{ checkoutUrl: string }> {
  const res = await fetch(`${BASE_URL[cfg.dodo.environment]}/checkouts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.dodo.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      product_cart: [{ product_id: cfg.dodo.products[opts.kind], quantity: 1 }],
      return_url: opts.returnUrl,
      metadata: opts.metadata,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Dodo checkout failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as { checkout_url?: string; payment_link?: string };
  const checkoutUrl = data.checkout_url || data.payment_link;
  if (!checkoutUrl) throw new Error("Dodo response missing checkout_url");
  return { checkoutUrl };
}
