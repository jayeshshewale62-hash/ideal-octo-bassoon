#!/usr/bin/env node
// Control the global clock in D1.
//   node scripts/clock.mjs hold     pause at 60:00 and unlock (use before launch)
//   node scripts/clock.mjs pause    freeze at the current remaining time
//   node scripts/clock.mjs start    start / resume the countdown. At launch (no saves yet) this opens
//                                   Season 1, frozen at 60:00 until the first save starts it.
//   node scripts/clock.mjs status   show the current state
// Add --local to act on the local dev database instead of production.
import { spawnSync } from "node:child_process";

const DB = "dontletitdie-online-db";
const NOW = "CAST(strftime('%s','now') AS INTEGER) * 1000";
const SQL = {
  hold: `UPDATE site_state SET is_locked = 0, paused_remaining_ms = 3600000, updated_at_ms = ${NOW} WHERE id = 1`,
  pause: `UPDATE site_state SET paused_remaining_ms = MAX(0, expires_at_ms - ${NOW}), updated_at_ms = ${NOW}
          WHERE id = 1 AND is_locked = 0 AND paused_remaining_ms IS NULL`,
  start: `UPDATE site_state SET expires_at_ms = ${NOW} + paused_remaining_ms, paused_remaining_ms = NULL, updated_at_ms = ${NOW}
          WHERE id = 1 AND paused_remaining_ms IS NOT NULL`,
};
const STATUS = `SELECT 'Season ' || season AS season,
                       CASE WHEN is_locked = 1 THEN 'SEASON OVER (next opens ' || datetime(next_season_at_ms / 1000, 'unixepoch') || ' UTC)'
                            WHEN paused_remaining_ms IS NOT NULL THEN 'PAUSED'
                            WHEN season_started_at_ms IS NULL THEN 'WAITING FOR FIRST SAVE'
                            ELSE 'RUNNING' END AS state,
                       printf('%02d:%02d', secs / 60, secs % 60) AS remaining,
                       total_saves, total_sabotages
                  FROM (SELECT *, MAX(0, CAST(COALESCE(paused_remaining_ms, expires_at_ms - ${NOW}) / 1000 AS INTEGER)) AS secs
                          FROM site_state WHERE id = 1)`;

const [cmd] = process.argv.slice(2);
const where = process.argv.includes("--local") ? "--local" : "--remote";
if (!SQL[cmd] && cmd !== "status") {
  console.error("Usage: node scripts/clock.mjs <hold|pause|start|status> [--local]");
  process.exit(1);
}

const run = (sql) =>
  spawnSync("npx", ["wrangler", "d1", "execute", DB, where, "--json", "--command", sql.replace(/\s+/g, " ")], {
    encoding: "utf8",
    shell: process.platform === "win32",
  });

if (cmd !== "status") {
  const r = run(`${SQL[cmd]} RETURNING id`);
  if (r.status !== 0) {
    console.error(r.stderr || r.stdout);
    process.exit(r.status ?? 1);
  }
  const changed = JSON.parse(r.stdout.slice(r.stdout.indexOf("[")))[0]?.results?.length ?? 0;
  if (!changed) console.log(`Nothing changed: the clock is not in a state that "${cmd}" applies to.`);
}
const r = run(STATUS);
if (r.status !== 0) {
  console.error(r.stderr || r.stdout);
  process.exit(r.status ?? 1);
}
console.table(JSON.parse(r.stdout.slice(r.stdout.indexOf("[")))[0].results);
