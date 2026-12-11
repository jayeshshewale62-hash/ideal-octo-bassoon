-- ════════════════════════════════════════════════════════════════════
-- Web push notifications. Safe to run more than once.
--   npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0007_push.sql
-- ════════════════════════════════════════════════════════════════════

-- One row per browser. id = first 32 hex chars of SHA-256(endpoint).
-- topics: comma list. 'alerts' = clock alerts for everyone (launch, under 5 / 2 minutes, death).
-- A browser that only asked to hear about its own spotlight has topics ''.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id            TEXT    PRIMARY KEY,
  endpoint      TEXT    NOT NULL UNIQUE,
  p256dh        TEXT    NOT NULL,
  auth          TEXT    NOT NULL,
  topics        TEXT    NOT NULL DEFAULT 'alerts',
  created_at_ms INTEGER NOT NULL,
  last_sent_ms  INTEGER,
  fail_count    INTEGER NOT NULL DEFAULT 0
);

-- Which browser bought a spotlight, so it can hear when it is dethroned or sabotaged.
CREATE TABLE IF NOT EXISTS push_owners (
  savior_id TEXT PRIMARY KEY,
  sub_id    TEXT NOT NULL
);

-- Broadcasts, sent in batches by /api/push/tick. key makes each alert happen once
-- ('launch', 'danger5:<savior id>', 'dead', ...). cursor = last subscription id sent to.
CREATE TABLE IF NOT EXISTS push_jobs (
  key           TEXT    PRIMARY KEY,
  payload       TEXT    NOT NULL,
  ttl_sec       INTEGER NOT NULL,
  created_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  cursor        TEXT    NOT NULL DEFAULT '',
  sent          INTEGER NOT NULL DEFAULT 0,
  done          INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_push_jobs_open ON push_jobs (done, created_at_ms);
