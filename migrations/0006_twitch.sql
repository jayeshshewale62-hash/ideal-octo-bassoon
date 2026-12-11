-- ════════════════════════════════════════════════════════════════════
-- Adds Twitch as a platform and a video_ref column (featured video from any platform, see
-- src/lib/video.ts). SQLite can't change a CHECK constraint in place, so the saviors table is
-- rebuilt with every row copied across. Safe to run more than once, but a re-run clears
-- video_ref (older rows fall back to youtube_video_id).
--   npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0006_twitch.sql
-- ════════════════════════════════════════════════════════════════════

DROP TABLE IF EXISTS saviors_new;

CREATE TABLE saviors_new (
  id               TEXT    PRIMARY KEY,
  name             TEXT    NOT NULL,
  handle           TEXT    NOT NULL,
  platform         TEXT    NOT NULL CHECK (platform IN ('youtube', 'instagram', 'x', 'tiktok', 'twitch')),
  profile_url      TEXT    NOT NULL CHECK (profile_url LIKE 'https://%'),
  youtube_video_id TEXT,
  video_ref        TEXT,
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

INSERT INTO saviors_new (id, name, handle, platform, profile_url, youtube_video_id, message, is_mega, paid_cents,
                         saved_with_sec, claimed_at_ms, dethroned_at_ms, held_seconds, clicks, is_hidden)
  SELECT id, name, handle, platform, profile_url, youtube_video_id, message, is_mega, paid_cents,
         saved_with_sec, claimed_at_ms, dethroned_at_ms, held_seconds, clicks, is_hidden
    FROM saviors;

DROP TABLE saviors;
ALTER TABLE saviors_new RENAME TO saviors;

CREATE INDEX IF NOT EXISTS idx_saviors_held    ON saviors (held_seconds DESC) WHERE is_hidden = 0 AND dethroned_at_ms IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_saviors_claimed ON saviors (claimed_at_ms DESC);
