-- Why the payment provider refused to create a checkout (status + the provider's error code/message,
-- never our key). Lets the owner see the real reason behind a "(ref P422L)" on the site.
CREATE TABLE IF NOT EXISTS payment_errors (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  at_ms      INTEGER NOT NULL,
  kind       TEXT NOT NULL,     -- save | mega | sabotage
  mode       TEXT NOT NULL,     -- live_mode | test_mode
  status     INTEGER NOT NULL,  -- provider HTTP status (0 = network error)
  detail     TEXT NOT NULL      -- provider's error code/message, max 300 chars
);
