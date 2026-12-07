/// <reference types="astro/client" />

interface Env {
  DB?: D1Database;
  PUBLIC_APP_URL?: string;
  DODO_PAYMENTS_API_KEY?: string;
  DODO_PAYMENTS_WEBHOOK_SECRET?: string;
  DODO_PAYMENTS_ENVIRONMENT?: string;
  DODO_PRODUCT_ID_SAVE?: string;
  DODO_PRODUCT_ID_MEGA?: string;
  DODO_PRODUCT_ID_SABOTAGE?: string;
  FORCE_DEMO?: string;
}

type Runtime = import("@astrojs/cloudflare").Runtime<Env>;

declare namespace App {
  interface Locals extends Runtime {}
}
