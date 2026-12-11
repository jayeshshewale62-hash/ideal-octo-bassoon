/**
 * Checkout funnel events for Google Tag Manager (window.dataLayer). GA4's recommended e-commerce
 * names are used where one fits, so GA4's funnel and monetization reports work without mapping:
 *
 *   view_item         a Save / Mega / Sabotage modal opened             (ecommerce)
 *   checkout_submit   pay button pressed and the form passed validation
 *   checkout_error    refused: reason = validation | cooldown | rate_limit | clock | server | network
 *   begin_checkout    redirecting to Dodo's checkout                    (ecommerce)
 *   purchase          back from Dodo and the payment shows on the clock (ecommerce, transaction_id)
 *   refund            back from Dodo, but the payment was auto-refunded (ecommerce, transaction_id)
 *   checkout_overlay_open        Dodo's checkout opened as an overlay on the page
 *   checkout_overlay_closed      the buyer closed the overlay without paying (abandoned)
 *   checkout_return_unconfirmed  back from Dodo, not confirmed within 30 s (abandoned or slow)
 *   share             GA4's share event (method, content_type, item_id), from lib/share.ts
 *
 * transaction_id is the random checkout ref, never a payment or personal id. Nothing is sent
 * unless a GTM tag listens for these events.
 */
export type Tier = "save" | "mega" | "sabotage";

const PRICE: Record<Tier, number> = { save: 2, mega: 10, sabotage: 1 };
const NAME: Record<Tier, string> = { save: "Save: reset to 60:00", mega: "Mega Savior", sabotage: "Sabotage: -5:00" };

type DL = Record<string, unknown>[];
const layer = (): DL | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { dataLayer?: DL };
  return (w.dataLayer ??= []);
};

export function track(event: string, params: Record<string, unknown> = {}) {
  try {
    layer()?.push({ event, ...params });
  } catch {}
}

export function trackEcommerce(event: "view_item" | "begin_checkout" | "purchase" | "refund", tier: Tier, transactionId?: string) {
  try {
    const dl = layer();
    if (!dl) return;
    if (transactionId) {
      // Once per checkout, even if the page is reloaded.
      const key = `dlid:tx:${event}:${transactionId}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    }
    dl.push({ ecommerce: null }); // GA4: clear the previous ecommerce object
    dl.push({
      event,
      tier,
      ecommerce: {
        currency: "USD",
        value: PRICE[tier],
        ...(transactionId ? { transaction_id: transactionId } : {}),
        items: [{ item_id: tier, item_name: NAME[tier], price: PRICE[tier], quantity: 1 }],
      },
    });
  } catch {}
}

/** Maps a refused /api/checkout response to a short reason for checkout_error. */
export function checkoutErrorReason(status: number): string {
  if (status === 429) return "rate_limit";
  if (status === 409 || status === 503) return "clock";
  if (status >= 400 && status < 500) return "validation";
  return "server";
}
