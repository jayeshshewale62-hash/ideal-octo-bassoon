/**
 * Admin auth for /admin/moderation and /api/admin/*. The secret is ADMIN_MODERATION_SECRET (a
 * Cloudflare Pages secret, at least 16 characters). Signing in sets an HttpOnly cookie holding
 * an expiry time and an HMAC of it, never the secret itself. Scripts may instead send
 * "Authorization: Bearer <secret>".
 */
export const ADMIN_COOKIE = "dlid_admin";
const SESSION_MS = 12 * 60 * 60 * 1000;
const enc = new TextEncoder();

export function adminSecret(locals: App.Locals): string | null {
  const env = (locals?.runtime?.env ?? {}) as Env;
  const s = (env.ADMIN_MODERATION_SECRET ?? "").trim();
  return s.length >= 16 ? s : null;
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time comparison (compares HMACs so lengths never leak). */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const k = "dlid-compare";
  const [x, y] = await Promise.all([hmac(k, a), hmac(k, b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export async function makeSessionCookie(secret: string, now = Date.now()): Promise<string> {
  const exp = now + SESSION_MS;
  const token = `${exp}.${await hmac(secret, `dlid-admin:${exp}`)}`;
  return `${ADMIN_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_MS / 1000}`;
}

export const CLEAR_COOKIE = `${ADMIN_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

function readCookie(request: Request, name: string): string | null {
  const m = (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return m ? m[1] : null;
}

export async function isAdmin(request: Request, secret: string | null, now = Date.now()): Promise<boolean> {
  if (!secret) return false;
  const auth = request.headers.get("authorization") ?? "";
  if (auth.startsWith("Bearer ")) return safeEqual(auth.slice(7).trim(), secret);
  const token = readCookie(request, ADMIN_COOKIE);
  const m = token?.match(/^(\d{13})\.([0-9a-f]{64})$/);
  if (!m || Number(m[1]) < now) return false;
  return safeEqual(m[2], await hmac(secret, `dlid-admin:${m[1]}`));
}

/** Cookie-authenticated form posts must come from this site (SameSite=Strict already blocks most CSRF). */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return !!request.headers.get("authorization");
  return origin === new URL(request.url).origin;
}
