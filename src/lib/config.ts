/** Runtime configuration from Cloudflare bindings (Astro.locals.runtime.env). */
export interface AppConfig {
  db: D1Database | null;
  appUrl: string;
  demo: boolean;
  waitlistGoal: number;
  dodo: {
    apiKey: string;
    webhookSecret: string;
    environment: "test_mode" | "live_mode";
    products: { save: string; mega: string; sabotage: string };
  };
}

export const DEFAULT_APP_URL = "https://dontletitdie.online";

function real(v: string | undefined): string {
  const s = (v ?? "").trim();
  if (!s || /(your[-_]|placeholder|changeme|xxxx)/i.test(s)) return "";
  return s;
}

export function getConfig(locals: App.Locals): AppConfig {
  const env = (locals?.runtime?.env ?? {}) as Env;
  const dodo = {
    apiKey: real(env.DODO_PAYMENTS_API_KEY),
    webhookSecret: real(env.DODO_PAYMENTS_WEBHOOK_SECRET),
    environment: (env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode") as
      | "test_mode"
      | "live_mode",
    products: {
      save: real(env.DODO_PRODUCT_ID_SAVE),
      mega: real(env.DODO_PRODUCT_ID_MEGA),
      sabotage: real(env.DODO_PRODUCT_ID_SABOTAGE),
    },
  };
  const db = env.DB ?? null;
  const dodoReady = !!(dodo.apiKey && dodo.webhookSecret && dodo.products.save && dodo.products.mega && dodo.products.sabotage);
  return {
    db,
    appUrl: (real(env.PUBLIC_APP_URL) || DEFAULT_APP_URL).replace(/\/+$/, ""),
    demo: env.FORCE_DEMO === "true" || !db || !dodoReady,
    waitlistGoal: parseGoal(env.PUBLIC_WAITLIST_GOAL),
    dodo,
  };
}

export const DEFAULT_WAITLIST_GOAL = 100;
function parseGoal(v: string | undefined): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= 1_000_000 ? n : DEFAULT_WAITLIST_GOAL;
}

export function json(data: unknown, init: ResponseInit & { cache?: string } = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", init.cache ?? "no-store");
  return new Response(JSON.stringify(data), { ...init, headers });
}
