/**
 * Environment detection. Anything missing or still holding a placeholder
 * value from .env.example flips the app into fully interactive Demo Mode.
 */
function isReal(v: string | undefined): v is string {
  if (!v) return false;
  const s = v.trim();
  if (!s) return false;
  return !/(your[-_]|placeholder|changeme|example\.com|xxxx)/i.test(s);
}

export const env = {
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, ""),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  dodoApiKey: process.env.DODO_PAYMENTS_API_KEY,
  dodoWebhookSecret: process.env.DODO_PAYMENTS_WEBHOOK_SECRET,
  dodoEnvironment: process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode",
  products: {
    save: process.env.DODO_PRODUCT_ID_SAVE,
    mega: process.env.DODO_PRODUCT_ID_MEGA,
    sabotage: process.env.DODO_PRODUCT_ID_SABOTAGE,
  },
  forceDemo: process.env.NEXT_PUBLIC_FORCE_DEMO === "true",
} as const;

export function isSupabaseConfigured(): boolean {
  return isReal(env.supabaseUrl) && isReal(env.supabaseAnonKey) && isReal(env.supabaseServiceKey);
}

export function isDodoConfigured(): boolean {
  return (
    isReal(env.dodoApiKey) &&
    isReal(env.dodoWebhookSecret) &&
    isReal(env.products.save) &&
    isReal(env.products.mega) &&
    isReal(env.products.sabotage)
  );
}

export function isDemoMode(): boolean {
  return env.forceDemo || !isSupabaseConfigured() || !isDodoConfigured();
}

/** Base URL for absolute links (checkout return URLs, captions). */
export function siteUrlFrom(req?: Request): string {
  if (env.siteUrl) return env.siteUrl;
  if (req) {
    const u = new URL(req.url);
    return `${u.protocol}//${u.host}`;
  }
  return "https://dontletitdie.lol";
}
