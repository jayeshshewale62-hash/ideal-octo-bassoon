import type { APIRoute } from "astro";
import { getConfig } from "@/lib/config";
import { getSnapshot } from "@/lib/db";

// /llms.txt — a short Markdown map of the site for AI tools and agents (https://llmstxt.org).
// Facts here must match /rules and /creators; the pre-launch line comes from the live state.
export const GET: APIRoute = async ({ locals }) => {
  const cfg = getConfig(locals);
  const u = cfg.appUrl;
  let status = "";
  if (!cfg.demo && cfg.db) {
    try {
      const snap = await getSnapshot(cfg.db, Date.now(), cfg.waitlistGoal);
      if (snap.siteState.paused_remaining_ms != null && !snap.siteState.is_locked)
        status = `\n**Status: not launched yet.** The first season starts when ${snap.waitlistGoal} people have joined the launch list${
          snap.waitlistCount != null ? ` (${snap.waitlistCount} so far)` : ""
        }. Anyone can join it for free on the homepage.\n`;
    } catch (err) {
      console.error("[llms.txt]", err);
    }
  }

  const body = `# dontletitdie.online

> One 60-minute countdown clock shared by the whole internet. Anyone can pay $2 to reset it to 60:00 and take the homepage spotlight with their name, link and video, or pay $1 to sabotage it by 5 minutes. If it ever hits 00:00, the season ends.
${status}
## How it works

- **$2 Save**: resets the clock to 60:00 and puts the saver's name, @handle, message, profile link (YouTube, Twitch, TikTok, Instagram or X) and optional video in the homepage spotlight until someone else saves.
- **$10 Mega Savior**: the same reset, plus a gold crown, an animated gold frame and a gold entry in the battle log.
- **$1 Sabotage**: takes 5:00 off the clock. A 10-second panic floor means a sabotage can never push it below 00:10, and each person can sabotage once every 3 minutes.
- **Seasons**: if the clock reaches 00:00 the season is over and the last savior becomes that season's Final Savior. A new season opens 30 minutes later, frozen at 60:00 until the first save.
- **Payments**: handled by Dodo Payments (Merchant of Record). The clock only changes after a verified payment confirmation; late payments that can no longer apply are refunded automatically.

## Main pages

- [Home: the live clock](${u}/): the countdown, the current savior in the spotlight, the battle log and the Hall of Fame.
- [Rules](${u}/rules): exactly how saves, Mega Saviors, sabotages, the panic floor and seasons work.
- [For creators](${u}/creators): what a $2 save gets a YouTube, Twitch, TikTok, Instagram or X creator, step by step, with an FAQ.
- [Savior profiles](${u}/sitemap.xml): every save gets a permanent page at ${u}/savior/<id>; the sitemap lists them.

## Policies

- [Terms of Service](${u}/terms)
- [Refund Policy](${u}/refund)
- [Privacy Policy](${u}/privacy)
- [Listing Moderation Policy](${u}/moderation): what a listing may contain, how listings are checked and reported.
- [Contact](${u}/contact)
`;
  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
};
