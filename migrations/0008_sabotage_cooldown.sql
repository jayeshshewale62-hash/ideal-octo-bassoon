-- ════════════════════════════════════════════════════════════════════
-- Per-user $1 sabotage cooldown. Safe to run more than once.
--   npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0008_sabotage_cooldown.sql
--
-- key = HMAC-SHA256(server secret, "ip:" + client IP) or (…, "sid:" + random browser id), hex.
-- No raw IP or browser id is ever stored. Rows past the cooldown are deleted as new ones arrive.
-- ════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS sabotage_cooldowns (
  key                 TEXT    PRIMARY KEY,
  last_sabotage_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sabotage_cooldowns_last ON sabotage_cooldowns (last_sabotage_at_ms);
