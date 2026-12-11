/**
 * Web Push sender on Web Crypto alone, so it runs on Cloudflare Workers without Node modules.
 *   RFC 8291  Message Encryption for Web Push (aes128gcm)
 *   RFC 8292  VAPID: the server signs a short-lived ES256 JWT for each push service
 */

const enc = new TextEncoder();

export interface PushTarget {
  endpoint: string;
  /** The browser's P-256 public key, base64url (65 bytes uncompressed). */
  p256dh: string;
  /** The browser's 16-byte auth secret, base64url. */
  auth: string;
}

export interface VapidKeys {
  /** Uncompressed P-256 public key, base64url. Also given to browsers as applicationServerKey. */
  publicKey: string;
  /** The private scalar `d`, base64url. */
  privateKey: string;
  /** mailto: or https: contact for the push services. */
  subject: string;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Page to open on click (same-origin path). */
  url?: string;
  /** Notifications with the same tag replace each other. */
  tag?: string;
}

export interface SendOptions {
  /** Seconds the push service keeps the message for an offline device. */
  ttl: number;
  urgency?: "very-low" | "low" | "normal" | "high";
  /** Replaces an undelivered message with the same topic (a-z, A-Z, 0-9, - and _, up to 32). */
  topic?: string;
}

export type SendResult = { ok: true; status: number } | { ok: false; status: number; gone: boolean };

export function b64u(data: ArrayBuffer | Uint8Array | string): string {
  const bytes = typeof data === "string" ? enc.encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64u(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", ikm as BufferSource, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: info as BufferSource },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

/** Encrypts one record for the browser's keys (RFC 8291 §3, RFC 8188 aes128gcm framing). */
export async function encryptPayload(target: Pick<PushTarget, "p256dh" | "auth">, plaintext: Uint8Array): Promise<Uint8Array> {
  const uaPublic = fromB64u(target.p256dh);
  const authSecret = fromB64u(target.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4 || authSecret.length < 16) throw new Error("bad subscription keys");

  const asKeys = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const asPublic = new Uint8Array((await crypto.subtle.exportKey("raw", asKeys.publicKey)) as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey("raw", uaPublic as BufferSource, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey } as EcdhKeyDeriveParams, asKeys.privateKey, 256),
  );

  const ikm = await hkdf(authSecret, shared, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);

  const key = await crypto.subtle.importKey("raw", cek as BufferSource, "AES-GCM", false, ["encrypt"]);
  // A single record, so the padding delimiter is 0x02 (last record).
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as BufferSource }, key, concat(plaintext, new Uint8Array([2])) as BufferSource),
  );

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, ciphertext);
}

let signingKey: { id: string; key: CryptoKey } | null = null;

async function vapidKey(v: VapidKeys): Promise<CryptoKey> {
  if (signingKey?.id === v.publicKey + v.privateKey) return signingKey.key;
  const pub = fromB64u(v.publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("VAPID_PUBLIC_KEY must be an uncompressed P-256 key");
  const jwk: JsonWebKey = { kty: "EC", crv: "P-256", x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: v.privateKey, ext: true };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  signingKey = { id: v.publicKey + v.privateKey, key };
  return key;
}

const jwtCache = new Map<string, { value: string; until: number }>();

/** `Authorization: vapid t=<JWT>, k=<public key>` for one push service origin. Reused for an hour. */
export async function vapidAuthorization(endpoint: string, v: VapidKeys, now = Date.now()): Promise<string> {
  const aud = new URL(endpoint).origin;
  const cacheKey = `${aud} ${v.publicKey}`;
  const hit = jwtCache.get(cacheKey);
  if (hit && hit.until > now) return hit.value;
  const value = await signVapid(aud, v, now);
  if (jwtCache.size > 50) jwtCache.clear();
  jwtCache.set(cacheKey, { value, until: now + 3_600_000 });
  return value;
}

async function signVapid(aud: string, v: VapidKeys, now: number): Promise<string> {
  const head = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = b64u(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: v.subject }));
  // Web Crypto returns the raw r||s signature, which is exactly JWS ES256.
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await vapidKey(v), enc.encode(`${head}.${claims}`));
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${v.publicKey}`;
}

export async function sendPush(target: PushTarget, msg: PushMessage, vapid: VapidKeys, opts: SendOptions): Promise<SendResult> {
  const body = await encryptPayload(target, enc.encode(JSON.stringify(msg)));
  const headers: Record<string, string> = {
    TTL: String(Math.max(0, Math.floor(opts.ttl))),
    Urgency: opts.urgency ?? "normal",
    "Content-Encoding": "aes128gcm",
    "Content-Type": "application/octet-stream",
    Authorization: await vapidAuthorization(target.endpoint, vapid),
  };
  if (opts.topic) headers.Topic = opts.topic;
  try {
    const res = await fetch(target.endpoint, { method: "POST", headers, body: body as BodyInit });
    // Drain the body so the connection can be reused.
    await res.arrayBuffer().catch(() => undefined);
    if (res.status >= 200 && res.status < 300) return { ok: true, status: res.status };
    return { ok: false, status: res.status, gone: res.status === 404 || res.status === 410 };
  } catch {
    return { ok: false, status: 0, gone: false };
  }
}
