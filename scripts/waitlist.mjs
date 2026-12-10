#!/usr/bin/env node
// The launch list (people who asked for an email when the clock starts).
//   npm run waitlist                  how many signed up, plus the latest 20
//   npm run waitlist -- --csv         also save every address to waitlist.csv (import it into Resend → Audiences)
//   npm run waitlist -- --clear       delete every address (do this after the launch email has gone out)
// Add --local to use the local dev database instead of production.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const DB = "dontletitdie-online-db";
const args = process.argv.slice(2);
const where = args.includes("--local") ? "--local" : "--remote";

function query(sql) {
  const r = spawnSync("npx", ["wrangler", "d1", "execute", DB, where, "--json", "--command", sql], {
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  if (r.status !== 0) {
    console.error(r.stderr || r.stdout);
    process.exit(r.status ?? 1);
  }
  return JSON.parse(r.stdout.slice(r.stdout.indexOf("[")))[0].results;
}

if (args.includes("--clear")) {
  const gone = query("DELETE FROM waitlist RETURNING email");
  console.log(`Deleted ${gone.length} address(es).`);
  process.exit(0);
}

const rows = query("SELECT email, created_at_ms, ref FROM waitlist ORDER BY created_at_ms DESC");
console.log(`${rows.length} people on the launch list.`);
for (const r of rows.slice(0, 20)) {
  console.log(`  ${new Date(r.created_at_ms).toLocaleString()}  ${r.email}${r.ref ? `  (ref: ${r.ref})` : ""}`);
}
if (rows.length > 20) console.log(`  …and ${rows.length - 20} more.`);

if (args.includes("--csv")) {
  const csv = ["email,signed_up_at,ref", ...rows.map((r) => `${r.email},${new Date(r.created_at_ms).toISOString()},${r.ref}`)];
  writeFileSync("waitlist.csv", csv.join("\n") + "\n");
  console.log("Saved waitlist.csv");
}
