import { env } from "./config";
import type { CheckoutKind } from "./types";

const BASE_URL = {
  test_mode: "https://test.dodopayments.com",
  live_mode: "https://live.dodopayments.com",
} as const;

export function productIdFor(kind: CheckoutKind): string {
  const id = env.products[kind];
  if (!id) throw new Error(`Missing Dodo product id for ${kind}`);
  return id;
}

export function kindForProductId(productId: string | undefined | null): CheckoutKind | null {
  if (!productId) return null;
  if (productId === env.products.save) return "save";
  if (productId === env.products.mega) return "mega";
  if (productId === env.products.sabotage) return "sabotage";
  return null;
}

/**
 * Creates a hosted Dodo Payments checkout session (cards, Apple Pay, Google Pay;
 * Dodo acts as Merchant of Record and handles global VAT / sales tax).
 * Metadata values must be strings.
 */
export async function createCheckoutSession(opts: {
  kind: CheckoutKind;
  returnUrl: string;
  metadata: Record<string, string>;
}): Promise<{ checkoutUrl: string; sessionId: string | null }> {
  const res = await fetch(`${BASE_URL[env.dodoEnvironment]}/checkouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.dodoApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      product_cart: [{ product_id: productIdFor(opts.kind), quantity: 1 }],
      return_url: opts.returnUrl,
      metadata: opts.metadata,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Dodo checkout failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const json = (await res.json()) as { checkout_url?: string; session_id?: string; payment_link?: string };
  const checkoutUrl = json.checkout_url || json.payment_link;
  if (!checkoutUrl) throw new Error("Dodo response missing checkout_url");
  return { checkoutUrl, sessionId: json.session_id ?? null };
}
