-- Which blog URLs have been sent to IndexNow (Bing, Yandex, ...), so each new post is submitted once,
-- automatically, by the every-minute cron tick (src/pages/api/push/tick.ts).
CREATE TABLE IF NOT EXISTS indexnow_log (
  url             TEXT PRIMARY KEY,
  ok              INTEGER NOT NULL DEFAULT 0,   -- 1 once IndexNow accepted it (200/202)
  status          INTEGER NOT NULL DEFAULT 0,   -- last HTTP status from IndexNow
  attempted_at_ms INTEGER NOT NULL
);
