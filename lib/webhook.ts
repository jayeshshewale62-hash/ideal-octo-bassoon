import { createHmac, timingSafeEqual } from "node:crypto";

export const WEBHOOK_TOLERANCE_SEC = 5 * 60;

export class WebhookVerificationError extends Error {}

/**
 * Standard Webhooks (Svix-compatible) verification, as used by Dodo Payments.
 *   signed content = `${webhook-id}.${webhook-timestamp}.${rawBody}`
 *   signature      = base64(HMAC-SHA256(base64decode(secret without "whsec_"), content))
 *   header         = space-separated list of "v1,<sig>"
 */
export function verifyStandardWebhook(
  rawBody: string,
  headers: Headers,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): void {
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatureHeader = headers.get("webhook-signature");
  if (!id || !timestamp || !signatureHeader) throw new WebhookVerificationError("Missing webhook headers");

  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || !/^\d+$/.test(timestamp)) throw new WebhookVerificationError("Bad timestamp");
  if (Math.abs(nowSec - ts) > WEBHOOK_TOLERANCE_SEC) throw new WebhookVerificationError("Timestamp outside tolerance");

  const key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${rawBody}`).digest();

  const ok = signatureHeader.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    let provided: Buffer;
    try {
      provided = Buffer.from(sig, "base64");
    } catch {
      return false;
    }
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  });
  if (!ok) throw new WebhookVerificationError("No matching signature");
}
