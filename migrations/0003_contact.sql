-- ════════════════════════════════════════════════════════════════════
-- Contact form messages (from /contact). Idempotent.
--   npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0003_contact.sql
-- Read them with:  npm run messages
-- ════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS contact_messages (
  id            TEXT    PRIMARY KEY,
  created_at_ms INTEGER NOT NULL,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL,
  topic         TEXT    NOT NULL CHECK (topic IN ('payment', 'report', 'business', 'other')),
  payment_id    TEXT    NOT NULL DEFAULT '',
  message       TEXT    NOT NULL,
  is_read       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages (created_at_ms DESC);
