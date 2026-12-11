-- ════════════════════════════════════════════════════════════════════
-- Community reports for listing moderation (see /moderation). Idempotent.
--   npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0005_moderation.sql
-- Review them at /admin/moderation (needs the ADMIN_MODERATION_SECRET secret).
-- ════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS moderation_reports (
  id            TEXT    PRIMARY KEY,
  target_type   TEXT    NOT NULL CHECK (target_type IN ('savior', 'event')),
  target_id     TEXT    NOT NULL,
  reason        TEXT    NOT NULL CHECK (reason IN ('spam', 'nsfw', 'hate', 'link')),
  created_at_ms INTEGER NOT NULL,
  status        TEXT    NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'actioned', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS idx_reports_open ON moderation_reports (status, created_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_reports_target ON moderation_reports (target_type, target_id);
