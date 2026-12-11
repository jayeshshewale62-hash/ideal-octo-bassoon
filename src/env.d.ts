/// <reference types="astro/client" />

interface Env {
  DB?: D1Database;
  PUBLIC_APP_URL?: string;
  /** Password for /admin/moderation (Cloudflare secret, 16+ characters). */
  ADMIN_MODERATION_SECRET?: string;
  /** Launch-list goal shown on the pre-launch progress bar (default 100). */
  PUBLIC_WAITLIST_GOAL?: string;
  DODO_PAYMENTS_API_KEY?: string;
  DODO_PAYMENTS_WEBHOOK_SECRET?: string;
  DODO_PAYMENTS_ENVIRONMENT?: string;
  DODO_PRODUCT_ID_SAVE?: string;
  DODO_PRODUCT_ID_MEGA?: string;
  DODO_PRODUCT_ID_SABOTAGE?: string;
  FORCE_DEMO?: string;
  /** Contact-form email alerts via Resend (optional; alerts are off until both are set). */
  RESEND_API_KEY?: string;
  CONTACT_NOTIFY_TO?: string;
  /** Optional sender, e.g. "dontletitdie.online <alerts@dontletitdie.online>" once the domain is verified in Resend. */
  CONTACT_NOTIFY_FROM?: string;
  /** Optional API base override (tests only). */
  RESEND_API_BASE?: string;
}

type Runtime = import("@astrojs/cloudflare").Runtime<Env>;

declare namespace App {
  interface Locals extends Runtime {}
}
