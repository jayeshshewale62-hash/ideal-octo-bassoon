/**
 * Standard Webhooks (Svix-compatible) verification using Web Crypto only — runs on Workers.
 *   signed content = `${webhook-id}.${webhook-timestamp}.${rawBody}`
 *   signature      = base64(HMAC-SHA256(base64decode(secret without "whsec_"), content))
 *   header         = space-separated list of "v1,<sig>"
 */
export const WEBHOOK_TOLERANCE_SEC = 5 * 60;

export class WebhookVerificationError extends Error {}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function verifyStandardWebhook(
  rawBody: string,
  headers: Headers,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<void> {
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatureHeader = headers.get("webhook-signature");
  if (!id || !timestamp || !signatureHeader) throw new WebhookVerificationError("Missing webhook headers");
  if (!/^\d+$/.test(timestamp)) throw new WebhookVerificationError("Bad timestamp");
  if (Math.abs(nowSec - Number(timestamp)) > WEBHOOK_TOLERANCE_SEC) {
    throw new WebhookVerificationError("Timestamp outside tolerance");
  }

  let keyBytes: Uint8Array<ArrayBuffer>;
  try {
    keyBytes = b64ToBytes(secret.startsWith("whsec_") ? secret.slice(6) : secret);
  } catch {
    throw new WebhookVerificationError("Bad secret");
  }
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${rawBody}`)),
  );

  const ok = signatureHeader.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    try {
      return timingSafeEqual(b64ToBytes(sig), expected);
    } catch {
      return false;
    }
  });
  if (!ok) throw new WebhookVerificationError("No matching signature");
}
