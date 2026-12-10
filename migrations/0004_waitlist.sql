-- ════════════════════════════════════════════════════════════════════
-- Launch waitlist: emails of people who asked to be told when the clock starts. Idempotent.
--   npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0004_waitlist.sql
-- See and export them with:  npm run waitlist
-- ════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS waitlist (
  email         TEXT    PRIMARY KEY,
  created_at_ms INTEGER NOT NULL,
  ref           TEXT    NOT NULL DEFAULT ''
);
