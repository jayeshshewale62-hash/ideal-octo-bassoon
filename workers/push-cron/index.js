/**
 * dontletitdie-push-cron: Cloudflare Pages has no cron triggers, so this tiny Worker runs every
 * minute and asks the site to send any due web push alerts. Each /api/push/tick call sends one
 * batch; it keeps calling while the site reports more to send (bounded by the subrequest limit).
 *
 * Secret: PUSH_CRON_SECRET (same value as the Pages project). Var: SITE_URL.
 */
const MAX_CALLS = 40;

async function tick(env) {
  const url = `${(env.SITE_URL || "https://dontletitdie.online").replace(/\/+$/, "")}/api/push/tick`;
  let sent = 0;
  for (let i = 0; i < MAX_CALLS; i++) {
    const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${env.PUSH_CRON_SECRET}` } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("tick failed", res.status, JSON.stringify(data));
      return;
    }
    sent += data.sent || 0;
    if (data.queued && data.queued.length) console.log("queued", data.queued.join(","));
    if (!data.more) break;
  }
  if (sent) console.log("sent", sent);
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(tick(env));
  },
};
