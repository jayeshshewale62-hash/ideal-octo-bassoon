-- ════════════════════════════════════════════════════════════════════
-- dontletitdie.online — Cloudflare D1 (SQLite) schema
--   npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0001_init.sql
-- Idempotent: safe to re-run.
-- ════════════════════════════════════════════════════════════════════

-- 1. Singleton global clock (id = 1). All times are Unix epoch milliseconds.
CREATE TABLE IF NOT EXISTS site_state (
  id                  INTEGER PRIMARY KEY CHECK (id = 1),
  expires_at_ms       INTEGER NOT NULL,
  is_locked           INTEGER NOT NULL DEFAULT 0,
  current_savior_id   TEXT,
  total_saves         INTEGER NOT NULL DEFAULT 0,
  total_sabotages     INTEGER NOT NULL DEFAULT 0,
  total_pool_cents    INTEGER NOT NULL DEFAULT 0,
  total_clicks        INTEGER NOT NULL DEFAULT 0,
  closest_save_sec    INTEGER,
  closest_save_handle TEXT,
  reactions_json      TEXT    NOT NULL DEFAULT '{"😱":0,"🔥":0,"💀":0,"🙏":0}',
  updated_at_ms       INTEGER NOT NULL
);

-- The clock starts 60 minutes after the migration runs.
INSERT OR IGNORE INTO site_state (id, expires_at_ms, updated_at_ms)
VALUES (1, CAST(strftime('%s', 'now') AS INTEGER) * 1000 + 3600000, CAST(strftime('%s', 'now') AS INTEGER) * 1000);

-- 2. Every creator who ever held the spotlight.
CREATE TABLE IF NOT EXISTS saviors (
  id               TEXT    PRIMARY KEY,
  name             TEXT    NOT NULL,
  handle           TEXT    NOT NULL,
  platform         TEXT    NOT NULL CHECK (platform IN ('youtube', 'instagram', 'x', 'tiktok', 'twitch')),
  profile_url      TEXT    NOT NULL CHECK (profile_url LIKE 'https://%'),
  youtube_video_id TEXT,
  message          TEXT    NOT NULL DEFAULT '',
  is_mega          INTEGER NOT NULL DEFAULT 0,
  paid_cents       INTEGER NOT NULL,
  saved_with_sec   INTEGER NOT NULL,
  claimed_at_ms    INTEGER NOT NULL,
  dethroned_at_ms  INTEGER,
  held_seconds     INTEGER NOT NULL DEFAULT 0,
  clicks           INTEGER NOT NULL DEFAULT 0,
  is_hidden        INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_saviors_held    ON saviors (held_seconds DESC) WHERE is_hidden = 0 AND dethroned_at_ms IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_saviors_claimed ON saviors (claimed_at_ms DESC);

-- 3. Append-only battle log. payment_id UNIQUE = webhook idempotency.
CREATE TABLE IF NOT EXISTS battle_events (
  id                     TEXT    PRIMARY KEY,
  payment_id             TEXT    UNIQUE NOT NULL,
  event_type             TEXT    NOT NULL CHECK (event_type IN ('save', 'mega_save', 'sabotage')),
  actor_name             TEXT    NOT NULL,
  actor_handle           TEXT    NOT NULL,
  platform               TEXT    NOT NULL,
  message                TEXT    NOT NULL DEFAULT '',
  amount_cents           INTEGER NOT NULL,
  remaining_sec_snapshot INTEGER NOT NULL,
  created_at_ms          INTEGER NOT NULL,
  is_hidden              INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_events_created ON battle_events (created_at_ms DESC);

-- ────────────────────────────────────────────────────────────────────
-- Moderation cheatsheet:
--   UPDATE saviors       SET is_hidden = 1 WHERE handle = 'badactor';
--   UPDATE battle_events SET is_hidden = 1 WHERE actor_handle = 'badactor';
-- Launch / restart the clock (60 minutes from now):
--   UPDATE site_state SET is_locked = 0,
--     expires_at_ms = CAST(strftime('%s','now') AS INTEGER) * 1000 + 3600000 WHERE id = 1;
-- ════════════════════════════════════════════════════════════════════
