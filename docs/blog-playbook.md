# Blog playbook

How each blog post is written, checked and published. A scheduled task runs every Monday, Wednesday and Friday
at 09:43 India time and publishes **one** post per run (about 3 a week), following this file.

## Each run

1. `git fetch origin main && git checkout ccr-c674df68-08lob5 && git merge --no-edit origin/main` (start from what's live).
2. Pick the next topic marked `todo` in the backlog below, in order. Skip any that would repeat an existing
   post (check titles, keywords and slugs in `src/content/blog/`) or that needs real activity that doesn't exist yet.
   If no good, distinct topic is left, publish nothing and add new topic ideas to the backlog instead of writing filler.
3. Re-read the fact sources (below) before writing: they are the only source of truth for how the site works.
4. Write the post as `src/content/blog/<slug>.md` (frontmatter schema: `src/content.config.ts`).
5. `node scripts/blog-thumbs.mjs` renders the new thumbnail into `public/blog/`. Look at it.
6. `node scripts/blog-check.mjs` must print OK. `npm run build` must finish with no errors;
   `npx astro check` must show no new errors in `src/`.
7. Serve the build (`npx wrangler pages dev ./dist --port 8788`) and check the new post: HTTP 200, one `<h1>`,
   JSON-LD parses with BlogPosting + FAQPage + BreadcrumbList, FAQ JSON-LD text appears on the page, every
   table-of-contents link has a matching `id`, no horizontal overflow at 360 px.
8. Mark the topic `done (<slug>, <date>)` in the backlog, commit (trailer below), push the branch, then
   `git push origin ccr-c674df68-08lob5:main` and confirm the Cloudflare Pages production deploy succeeded.
9. Report: the published title with its link, anything skipped and why, and how many `todo` topics remain.

## Writing rules

- **Accuracy first.** Every statement about prices, rules, timings or features must match the fact sources.
  Never invent numbers: no player counts, revenue, views, "thousands of creators", testimonials or quotes.
  The clock has no saves yet: don't describe activity that hasn't happened. Real stats may only come from the
  live D1 database (`site_state`, `saviors`, `battle_events`), read-only, on the day of writing.
- External facts (history, other websites): only well-documented ones; avoid exact figures you can't verify.
- Answer the search query in the first paragraph (bold the one-sentence answer), then explain.
- 900–1,400 words in the body (the checker's minimum is 800); `##` sections, `###` where useful; at least one
  table or numbered list; 3+ internal links (to `/`, `/rules`, `/creators`, `/moderation` or other posts).
- 3–5 key takeaways and 4–5 FAQ entries in frontmatter (FAQ answers 35–60 words each), each a direct answer that a snippet can quote whole.
- `seoTitle` ≤ 60 characters with the keyword first; `description` 120–160 characters.
- `published`: today's date with a UTC time **earlier than the current time** (future-dated posts stay hidden).
- Plain, friendly English. No keyword stuffing, no clickbait, no claims of guaranteed views or results.
- Slug: lowercase-words-with-hyphens, short, contains the keyword.

## Google Discover and AI answers (ChatGPT, Perplexity, Claude, Gemini, Google AI Overviews)

- **3–5 `takeaways`** in frontmatter: one-sentence facts that make sense when quoted alone. Name the site
  ("dontletitdie.online") and give the exact number ("$1", "5 minutes", "00:10") in each.
- **Define the entity early.** The first paragraph says plainly what dontletitdie.online is when the topic
  needs it, using the same wording as the homepage, so every page describes the site the same way.
- **One question per section.** Phrase `##` headings the way people ask ("How long does the spotlight last?")
  and answer in the first sentence under each one.
- **Tables for comparisons and numbers**, numbered lists for steps: both are lifted whole by AI answers.
- **Real, dated facts beat evergreen filler.** When the live D1 data shows something new (a season ended, a
  record hold, a busy weekend), prefer a timely post about it: Discover favours fresh, specific stories.
  Read the numbers on the day and say when they're from.
- **External facts get a source.** Link to a reputable page (official site, Wikipedia, major publication)
  for any outside claim, only if you can confirm the link exists. Otherwise leave the claim out.
- **Headlines that are specific, not clickbait.** Curiosity is fine, misleading or sensational wording isn't
  (Google demotes it in Discover). The thumbnail headline matches what the post delivers.
- **Images:** `node scripts/blog-thumbs.mjs` makes the 16:9, 4:3 and 1:1 versions; the pages already set
  `max-image-preview:large`, so Discover can show them large. Set `thumbClock` (e.g. "00:00") when
  the accent's default clock readout doesn't fit the topic.
- **Author:** every post is bylined to Jayesh Shewale automatically (`src/lib/authors.ts`, author page
  `/author/jayesh-shewale`, Person in the structured data). Add profile links to `sameAs` there when he provides them.
- Each new post goes to IndexNow (Bing → ChatGPT search, Copilot) automatically within a minute or two of
  the deploy (the cron tick, `src/lib/blog-indexnow.ts`); nothing to do by hand.

## Fact sources

`src/pages/rules.astro`, `src/lib/faq.ts`, `src/lib/howItWorks.ts`, `src/pages/creators.astro`,
`src/pages/moderation.astro`, `src/pages/refund.astro`, `src/lib/types.ts` (timings),
`src/lib/db.ts` (how saves and sabotages are applied), `src/pages/api/checkout.ts` (what's checked before payment).

## Commit trailer

```
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_015rtpmzWTS5DihWksje3uj4
```

## Topic backlog

Status: `todo` or `done (<slug>, <date>)`.

| # | Topic | Target search phrase | Status |
| --- | --- | --- | --- |
| 1 | What is Don't Let It Die (pillar explainer) | 60 minute countdown website | done (what-is-dont-let-it-die, 2026-12-23) |
| 2 | How to save the clock / promote a channel for $2 | promote youtube channel for $2 | done (how-to-save-the-clock, 2026-12-23) |
| 3 | Sabotage, the panic floor and the cooldown | sabotage countdown clock | done (sabotage-explained, 2026-12-23) |
| 4 | Stream and video ideas around a live countdown | countdown stream ideas | done (countdown-stream-ideas, 2026-12-23) |
| 5 | Websites like The Button | websites like the button | done (websites-like-the-button, 2026-12-23) |
| 6 | Adding the live clock to OBS / Streamlabs as a browser source | add website to obs browser source | done (add-live-clock-to-obs, 2026-12-25) |
| 7 | Mega Savior vs. Standard Save: which to choose | mega savior vs save | done (mega-savior-vs-save, 2026-12-31) |
| 8 | What happens when the clock hits zero: seasons and Final Saviors | countdown season end | done (what-happens-when-the-clock-hits-zero, 2026-12-31) |
| 9 | The Hall of Fame: how the longest-hold leaderboard works | longest hold leaderboard | done (hall-of-fame-longest-hold, 2027-01-01) |
| 10 | Your savior profile page: using it as a link in bio | link in bio page for creators | todo |
| 11 | Is it safe to pay? Merchant of Record, verified payments and refunds | is dontletitdie.online safe | todo |
| 12 | What you can and can't put in the spotlight (moderation) | creator listing rules | todo |
| 13 | Putting a YouTube Short in the spotlight | promote youtube shorts | todo |
| 14 | Putting a TikTok in the spotlight | promote tiktok video | todo |
| 15 | Putting a Twitch clip in the spotlight | promote twitch clip | todo |
| 16 | Putting an Instagram Reel in the spotlight | promote instagram reels | todo |
| 17 | Putting an X post in the spotlight | promote x post | todo |
| 18 | The live battle log explained | live battle log | todo |
| 19 | Saviors vs. Saboteurs: the tug-of-war bar explained | saviors vs saboteurs | todo |
| 20 | Last-minute saves: strategy near the panic floor | last second save strategy | todo |
| 21 | Sabotage timing: when a $1 sabotage matters most | when to sabotage | todo |
| 22 | How one clock stays in sync for everyone | synchronized countdown website | todo |
| 23 | Sharing the live clock: live links and link previews | share live countdown link | todo |
| 24 | Getting alerted when the clock is low (notifications) | countdown notifications | todo |
| 25 | The reaction dock: what the emoji reactions do | live emoji reactions website | todo |
| 26 | Why $2? What each price buys, side by side | $2 shoutout | todo |
| 27 | Rally your Discord server to save the clock | discord community challenge ideas | todo |
| 28 | Coordinated saves: running a community "hold the clock" event | community challenge ideas | todo |
| 29 | The Million Dollar Homepage: the story and what it teaches | million dollar homepage | todo |
| 30 | Reddit's The Button: the full story | reddit the button | todo |
| 31 | r/place: how a shared canvas became a battlefield | r/place history | todo |
| 32 | Twitch Plays Pokémon: when chat played the game | twitch plays pokemon | todo |
| 33 | One Million Checkboxes and real-time shared websites | one million checkboxes | todo |
| 34 | Glossary: every term on dontletitdie.online | dontletitdie glossary | todo |
| 35 | Cheap ways for small creators to get seen (honest comparison) | cheap promotion for small creators | todo |
| 36 | Countdown timers and attention: why ticking clocks pull us in | why countdown timers work | todo |
| 37 | Beginner's questions: 20 quick answers | dontletitdie faq | todo |
| 38 | Season recap (only once a season has real activity; data from D1) | season recap | todo |
