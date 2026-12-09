-- ════════════════════════════════════════════════════════════════════
-- Launch pause: while paused_remaining_ms is set, the clock is frozen at that
-- value, checkout is refused, payments can't apply and the clock can't lock.
--   npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0002_pause.sql
-- Run once (SQLite has no ADD COLUMN IF NOT EXISTS; a second run fails harmlessly
-- with "duplicate column name").
-- ════════════════════════════════════════════════════════════════════

ALTER TABLE site_state ADD COLUMN paused_remaining_ms INTEGER;

-- Hold (pause at 60:00, unlocked):   npm run clock:hold
-- Pause at the current time:         npm run clock:pause
-- Start / resume the countdown:      npm run clock:start
