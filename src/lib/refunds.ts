/**
 * Automatic refunds for payments we can't honour:
 *   clock_locked     the clock died (or was paused) while the buyer was in checkout
 *   invalid_details  the checkout details failed validation when the payment landed
 *
 * Safe under webhook retries: one payment_refunds row per payment_id, and the Dodo call carries an
 * idempotency key derived from the payment, so a payment is never refunded twice. Network errors,
 * Dodo 5xx and 429 throw RetryableRefundError so the webhook answers 500 and Dodo retries it later.
 * Other refusals (a 4xx) are recorded as `error` for the owner to handle by hand.
 */
import type { AppConfig } from "./config";
import { createRefund, DodoError, type DodoRefundStatus } from "./dodo";
import type { CheckoutKind } from "./types";

export type RefundReason = "clock_locked" | "invalid_details";
export type RefundRowStatus = "requesting" | DodoRefundStatus | "error";

const REASON_TEXT: Record<RefundReason, string> = {
  clock_locked: "Automatic refund: the clock couldn't take this payment when it arrived (the season had ended, the clock was paused, or a sabotage came before the season started).",
  invalid_details: "Automatic refund: the details sent with this checkout could not be applied.",
};

export class RetryableRefundError extends Error {}

export const isCheckoutRef = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{32}$/.test(v);

export function newCheckoutRef(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** True if this payment is already being refunded: the webhook must not apply it after all. */
export async function hasRefund(db: D1Database, paymentId: string): Promise<boolean> {
  return !!(await db.prepare("SELECT 1 FROM payment_refunds WHERE payment_id = ?1").bind(paymentId).first());
}

export async function autoRefund(
  cfg: AppConfig,
  db: D1Database,
  p: { paymentId: string; ref: string | null; kind: CheckoutKind; amountCents: number; reason: RefundReason },
  now = Date.now(),
): Promise<{ status: RefundRowStatus; refundId?: string | null; repeat?: boolean }> {
  const row = await db
    .prepare("SELECT status, refund_id FROM payment_refunds WHERE payment_id = ?1")
    .bind(p.paymentId)
    .first<{ status: RefundRowStatus; refund_id: string | null }>();
  // Already accepted by Dodo (or definitively failed there): nothing more to do automatically.
  if (row && row.status !== "requesting" && row.status !== "error") return { status: row.status, refundId: row.refund_id, repeat: true };

  await db
    .prepare(
      `INSERT INTO payment_refunds (payment_id, checkout_ref, kind, amount_cents, reason, status, attempts, created_at_ms, updated_at_ms)
       VALUES (?1, ?2, ?3, ?4, ?5, 'requesting', 1, ?6, ?6)
       ON CONFLICT(payment_id) DO UPDATE SET status = 'requesting', attempts = attempts + 1, updated_at_ms = ?6`,
    )
    .bind(p.paymentId, p.ref, p.kind, p.amountCents, p.reason, now)
    .run();

  try {
    const r = await createRefund(cfg, {
      paymentId: p.paymentId,
      reason: REASON_TEXT[p.reason],
      metadata: { auto_refund: "true", reason: p.reason },
    });
    await db
      .prepare("UPDATE payment_refunds SET status = ?2, refund_id = ?3, error = NULL, updated_at_ms = ?4 WHERE payment_id = ?1")
      .bind(p.paymentId, r.status, r.refundId || null, Date.now())
      .run();
    return { status: r.status, refundId: r.refundId };
  } catch (err) {
    const retryable = !(err instanceof DodoError) || err.status >= 500 || err.status === 429;
    const msg = err instanceof DodoError ? `HTTP ${err.status}: ${err.detail}` : err instanceof Error ? err.message : String(err);
    await db
      .prepare("UPDATE payment_refunds SET status = 'error', error = ?2, updated_at_ms = ?3 WHERE payment_id = ?1")
      .bind(p.paymentId, msg.slice(0, 300), Date.now())
      .run();
    if (retryable) throw new RetryableRefundError(msg);
    return { status: "error" };
  }
}

/** refund.succeeded / refund.failed webhooks: keep our row in step with Dodo. */
export async function recordRefundEvent(db: D1Database, paymentId: string, refundId: string | null, status: "succeeded" | "failed") {
  await db
    .prepare(
      "UPDATE payment_refunds SET status = ?2, refund_id = COALESCE(?3, refund_id), updated_at_ms = ?4 WHERE payment_id = ?1",
    )
    .bind(paymentId, status, refundId, Date.now())
    .run();
}

/** What the buyer sees after returning from checkout: null = no refund for this checkout. */
export type RefundState = { state: "refunded" | "issue"; reason: RefundReason };

export async function refundStateForRef(db: D1Database, ref: string): Promise<RefundState | null> {
  const row = await db
    .prepare("SELECT status, reason FROM payment_refunds WHERE checkout_ref = ?1 ORDER BY created_at_ms DESC LIMIT 1")
    .bind(ref)
    .first<{ status: RefundRowStatus; reason: RefundReason }>();
  if (!row) return null;
  return { state: row.status === "failed" || row.status === "error" ? "issue" : "refunded", reason: row.reason };
}
