-- Seasons: when the clock hits 00:00 the season ends instead of the site locking forever.
--   running         is_locked = 0, season_started_at_ms set
--   waiting         is_locked = 0, season_started_at_ms NULL: frozen at 60:00 until the first save
--   season over     is_locked = 1, next_season_at_ms = when the next season opens
-- When next_season_at_ms passes, the season is archived into `seasons` and the next one opens
-- in the waiting state (src/lib/db.ts). Saviors and battle events keep the season they belong to.
-- Apply: npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0010_seasons.sql
ALTER TABLE site_state ADD COLUMN season INTEGER NOT NULL DEFAULT 1;
ALTER TABLE site_state ADD COLUMN season_started_at_ms INTEGER;
ALTER TABLE site_state ADD COLUMN next_season_at_ms INTEGER;
ALTER TABLE saviors ADD COLUMN season INTEGER NOT NULL DEFAULT 1;
ALTER TABLE battle_events ADD COLUMN season INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS seasons (
  number              INTEGER PRIMARY KEY,
  started_at_ms       INTEGER,
  ended_at_ms         INTEGER NOT NULL,
  final_savior_id     TEXT,
  total_saves         INTEGER NOT NULL DEFAULT 0,
  total_sabotages     INTEGER NOT NULL DEFAULT 0,
  total_pool_cents    INTEGER NOT NULL DEFAULT 0,
  closest_save_sec    INTEGER,
  closest_save_handle TEXT
);

-- A season already under way keeps running; one with no saves yet waits for its first save.
UPDATE site_state SET season_started_at_ms = COALESCE(
    (SELECT MIN(claimed_at_ms) FROM saviors), updated_at_ms)
  WHERE id = 1 AND total_saves > 0;
-- A clock that already died under the old "locked forever" rule ends Season 1 now.
UPDATE site_state SET next_season_at_ms = expires_at_ms WHERE id = 1 AND is_locked = 1;
