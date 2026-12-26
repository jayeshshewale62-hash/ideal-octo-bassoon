import type { APIRoute } from "astro";
import { getConfig } from "@/lib/config";
import { getSnapshot } from "@/lib/db";
import { buildDemoSnapshot } from "@/lib/demo";
import { formatDuration } from "@/lib/format";
import { PLATFORM_LABEL } from "@/lib/platforms";
import type { Savior } from "@/lib/types";
import { getPosts } from "@/lib/blog";
import { AUTHOR, authorPath } from "@/lib/authors";

// /llms.txt — a short Markdown map of the site for AI tools and agents (https://llmstxt.org).
// Facts here must match /rules, /creators, /moderation and the homepage FAQ. The launch status and the
// Hall of Fame come from the live state.

/** Creator-chosen text inside Markdown: keep it on one line and unable to open links or emphasis. */
const md = (s: string) => s.replace(/[\r\n]+/g, " ").replace(/([\\`*_[\]<>|])/g, "\\$1").trim();

export const GET: APIRoute = async ({ locals }) => {
  const cfg = getConfig(locals);
  const u = cfg.appUrl;
  let status = "";
  let top: Savior[] = [];
  try {
    const snap = cfg.demo ? buildDemoSnapshot(Date.now()) : cfg.db ? await getSnapshot(cfg.db, Date.now(), cfg.waitlistGoal) : null;
    if (snap) {
      top = snap.longestSurvivors.slice(0, 3);
      if (!cfg.demo && snap.siteState.paused_remaining_ms != null && !snap.siteState.is_locked)
        status = `\n**Status: not launched yet.** The first season starts when ${snap.waitlistGoal} people have joined the launch list${
          snap.waitlistCount != null ? ` (${snap.waitlistCount} so far)` : ""
        }. Anyone can join it for free on the homepage.\n`;
    }
  } catch (err) {
    console.error("[llms.txt]", err);
  }

  const hof = top.length
    ? top
        .map(
          (s, i) =>
            `${i + 1}. [${md(s.name)} (@${md(s.handle)})](${u}/savior/${s.id}): held the spotlight for ${formatDuration(s.held_seconds)}, ${PLATFORM_LABEL[s.platform]} creator.`,
        )
        .join("\n")
    : "No records yet: the Hall of Fame fills up once saviors have been dethroned.";

  const posts = await getPosts();
  const blog = posts.length
    ? `\n## Blog\n\n${posts.map((p) => `- [${md(p.data.title)}](${u}/blog/${p.id}): ${md(p.data.description)}`).join("\n")}\n`
    : "";

  const body = `# dontletitdie.online

> dontletitdie.online is a single 60-minute countdown clock shared by the whole internet: everyone sees the same clock, counting down in real time. Anyone can pay $2.00 (USD) to reset it to 60:00 and put their name, @handle, message and creator link (YouTube, Instagram, X, TikTok or Twitch) in the homepage spotlight until someone else saves it; $10.00 buys the same reset as a gold Mega Savior; $1.00 sabotages the clock by taking 5 minutes off, never below 00:10. If the clock ever reaches 00:00, the season ends, the last savior becomes its Final Savior, and a new season opens 30 minutes later. Every listing must follow the moderation policy: direct links to the creator's own page only; no adult content, hate speech, harassment, illegal goods, gambling, scams, link shorteners or impersonation; anyone can report a listing with its Report button.
${status}
## Pricing (USD)

- **Save, $2.00**: resets the clock to 60:00 and takes the homepage spotlight until the next save. Every save also gets a permanent profile page at ${u}/savior/<id>.
- **Mega Savior, $10.00**: the same reset, plus a gold crown, an animated gold frame and a gold entry in the live battle log.
- **Sabotage, $1.00**: takes 5:00 off the clock. A 10-second panic floor means it can never push the clock below 00:10, and each person can sabotage once every 3 minutes (checked before checkout, so nobody is charged for a sabotage that can't happen).
- Payments are handled by Dodo Payments (Merchant of Record). The clock only changes after a cryptographically verified payment confirmation; payments that arrive too late to apply are refunded automatically.

## Main pages

- [Home: the live clock](${u}/): the countdown, the current savior in the spotlight, the live battle log, the Hall of Fame and the FAQ.
- [For creators](${u}/creators): what a $2 save gets a YouTube, Instagram, X, TikTok or Twitch creator, step by step.
- [Rules](${u}/rules): exactly how saves, Mega Saviors, sabotages, the panic floor and seasons work.
- [Moderation policy](${u}/moderation): what a listing may contain, how listings are checked, and how to report one.
- [Blog](${u}/blog): guides to the clock, sabotage and seasons, and ideas for creators.
- [About the creator](${u}${authorPath()}): ${md(AUTHOR.short)}
- [Full text](${u}/llms-full.txt): this summary plus the FAQ and every blog post in full, in one Markdown file.
${blog}
## Hall of Fame: top 3 longest survivors

${hof}

## Policies and contact

- [Terms of Service](${u}/terms)
- [Refund Policy](${u}/refund)
- [Privacy Policy](${u}/privacy)
- [Contact](${u}/contact): support@dontletitdie.online
- [Sitemap](${u}/sitemap.xml): every public savior profile page.
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
};
