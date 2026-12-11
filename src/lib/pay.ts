/**
 * Opens Dodo's hosted checkout as an overlay on top of the clock, so the buyer never leaves the
 * page (and can still see the clock behind it on larger screens). After payment Dodo's script
 * sends the page to the checkout's return URL, exactly like the full-page flow did.
 *
 * If the overlay script can't load or the overlay reports an error before it opens, falls back
 * to the full-page redirect, so a purchase is never blocked by the overlay.
 */
import { track } from "./track";

export type PayMode = "test" | "live";

type Sdk = typeof import("dodopayments-checkout").DodoPayments;
let sdk: Promise<Sdk> | null = null;
let handlers: { onClosed?: () => void; onError?: () => void } = {};
let initializedMode: PayMode | null = null;

function load(): Promise<Sdk> {
  sdk ??= import("dodopayments-checkout").then((m) => m.DodoPayments);
  return sdk;
}

/** Starts loading the overlay script early (e.g. when a checkout modal opens). */
export function prefetchPay() {
  void load().catch(() => {
    sdk = null;
  });
}

export async function openPayment(
  checkoutUrl: string,
  mode: PayMode | undefined,
  opts: { tier: string; onClosed: () => void },
): Promise<void> {
  const redirect = () => {
    window.location.href = checkoutUrl;
  };
  if (!mode) return redirect();
  let opened = false;
  try {
    const DodoPayments = await load();
    if (initializedMode !== mode) {
      DodoPayments.Initialize({
        mode,
        displayType: "overlay",
        onEvent: (e) => {
          if (e.event_type === "checkout.opened") opened = true;
          if (e.event_type === "checkout.closed") handlers.onClosed?.();
          if (e.event_type === "checkout.error") {
            console.warn("[pay] checkout error", e.data);
            handlers.onError?.();
          }
        },
      });
      initializedMode = mode;
    }
    handlers = {
      onClosed: () => {
        track("checkout_overlay_closed", { tier: opts.tier });
        opts.onClosed();
      },
      // Before the checkout has shown, an error means the overlay itself failed: use the full page.
      onError: () => {
        if (!opened) {
          try {
            DodoPayments.Checkout.close();
          } catch {}
          redirect();
        }
      },
    };
    DodoPayments.Checkout.open({ checkoutUrl, options: { showTimer: false } });
    track("checkout_overlay_open", { tier: opts.tier });
  } catch (err) {
    console.warn("[pay] overlay unavailable, using full-page checkout:", err);
    redirect();
  }
}
