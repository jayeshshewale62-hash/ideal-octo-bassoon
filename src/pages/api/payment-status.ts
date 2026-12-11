import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { isCheckoutRef, refundStateForRef } from "@/lib/refunds";

/**
 * GET /api/payment-status?r=<checkout ref>: lets the page a buyer returns to say "you were
 * refunded" when their payment arrived after the clock died. The ref is a random 128-bit id only
 * the buyer's browser has (it's in their return URL), and the answer holds nothing personal.
 */
export const GET: APIRoute = async ({ locals, url }) => {
  const cfg = getConfig(locals);
  const ref = url.searchParams.get("r");
  if (cfg.demo || !isCheckoutRef(ref)) return json({ refund: null }, { headers: { "Cache-Control": "no-store" } });
  try {
    return json({ refund: await refundStateForRef(cfg.db!, ref) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[payment-status]", err);
    return json({ refund: null }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};
