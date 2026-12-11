-- Automatic refunds for payments that arrive when they can't be applied: the clock died (or was
-- paused) while the buyer was in checkout, or the checkout details failed validation.
-- One row per Dodo payment; the payment_id primary key keeps webhook retries idempotent.
-- Apply: npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0009_payment_refunds.sql
CREATE TABLE IF NOT EXISTS payment_refunds (
  payment_id    TEXT PRIMARY KEY,
  checkout_ref  TEXT,                 -- random id from /api/checkout, also in the return URL (?r=)
  kind          TEXT,                 -- save | mega | sabotage
  amount_cents  INTEGER NOT NULL DEFAULT 0,
  reason        TEXT NOT NULL,        -- clock_locked | invalid_details
  status        TEXT NOT NULL,        -- requesting | pending | review | succeeded | failed | error
  refund_id     TEXT,
  error         TEXT,                 -- last failure, for the owner (never shown to buyers)
  attempts      INTEGER NOT NULL DEFAULT 0,
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payment_refunds_ref ON payment_refunds (checkout_ref);
CREATE INDEX IF NOT EXISTS idx_payment_refunds_status ON payment_refunds (status);
