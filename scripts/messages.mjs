#!/usr/bin/env node
// Read messages sent through /contact.
//   npm run messages                      unread messages, newest first
//   npm run messages -- --all             the latest 50, read or not
//   npm run messages -- --mark-read       show unread messages, then mark them read
// Add --local to read the local dev database instead of production.
import { spawnSync } from "node:child_process";

const DB = "dontletitdie-online-db";
const args = process.argv.slice(2);
const where = args.includes("--local") ? "--local" : "--remote";
const all = args.includes("--all");
const markRead = args.includes("--mark-read");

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

const TOPIC = { payment: "Payment or refund", report: "Report", business: "Press / partnership", other: "Other" };
const rows = query(
  `SELECT id, created_at_ms, name, email, topic, payment_id, message, is_read FROM contact_messages
   ${all ? "" : "WHERE is_read = 0"} ORDER BY created_at_ms DESC LIMIT 50`,
);

if (!rows.length) {
  console.log(all ? "No messages yet." : "No unread messages. (Use --all to see older ones.)");
  process.exit(0);
}

for (const m of rows) {
  console.log("─".repeat(72));
  console.log(`${new Date(m.created_at_ms).toLocaleString()}  ·  ${TOPIC[m.topic] ?? m.topic}${m.is_read ? "" : "  ·  NEW"}`);
  console.log(`From: ${m.name} <${m.email}>${m.payment_id ? `  ·  Payment: ${m.payment_id}` : ""}`);
  console.log("");
  console.log(m.message);
}
console.log("─".repeat(72));
console.log(`${rows.length} message(s).`);

if (markRead) {
  const ids = rows.filter((m) => !m.is_read).map((m) => `'${String(m.id).replace(/[^0-9a-f-]/gi, "")}'`);
  if (ids.length) {
    query(`UPDATE contact_messages SET is_read = 1 WHERE id IN (${ids.join(",")})`);
    console.log(`Marked ${ids.length} as read.`);
  }
}
