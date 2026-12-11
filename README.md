# 💣 dontletitdie.online

**The internet's 60-minute clock. Don't let it die.** → https://dontletitdie.online

A real-time global countdown on **Cloudflare's Always-Free tier**. Creators pay **$2 to reset the clock to 60:00**
and take the homepage spotlight, **$10 for a gold Mega Savior crown**, or **$1 to sabotage** and shave 5:00 off.
If it ever reaches `00:00`, the **season is over**: the last savior becomes that season's Final Savior, and after a
30-minute break the next season opens, frozen at 60:00 until its first save.

| Layer       | Choice                                                                              | Cost   |
| ----------- | ----------------------------------------------------------------------------------- | ------ |
| Hosting     | Cloudflare Pages + Pages Functions (Workers), unlimited static bandwidth, DDoS shield | **$0** |
| Database    | Cloudflare D1 (SQLite): 5 GB, 5M reads/day, never pauses                          | **$0** |
| Realtime    | 3s adaptive polling + 1s edge micro-cache (no WebSockets or Durable Objects)        | **$0** |
| Payments    | Dodo Payments (Merchant of Record, global cards, Apple/Google Pay, tax handled)     | $0/mo fixed, per-transaction fees only |
| Frontend    | Astro 5 SSR + React 19 islands, Tailwind 3, Framer Motion, canvas-confetti, Web Audio | —      |

---

## ⚡ Run it locally (Demo Mode, 30 seconds)

```bash
npm install
npm run dev            # → http://localhost:4321
```

Without Dodo keys, the app runs in fully interactive **Demo Mode**:
- sample saviors and a clock starting at `04:38.0`
- simulated Save / Mega / Sabotage modals and the viral share card
- a **Test 00:12** button in the header to record the critical → locked sequence

To run the production build on the real Workers runtime (workerd) locally:

```bash
npm run build && npm run preview     # → http://localhost:8788
```

---

## 🚀 Deploy free forever

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up) and a
[Dodo Payments](https://dodopayments.com) account. Run `npx wrangler login` once.

### 1. Create the free D1 database

```bash
npx wrangler d1 create dontletitdie-online-db
```

Copy the printed `database_id` into `wrangler.toml`, replacing `PASTE_YOUR_DATABASE_ID_HERE`.

> `compatibility_date` can be any date. React's server renderer is aliased to its edge build in
> `astro.config.mjs`, so the app doesn't depend on `MessageChannel`, which Workers only expose from 2025-08-15.

### 2. Run the migrations

```bash
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0001_init.sql
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0002_pause.sql
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0003_contact.sql
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0004_waitlist.sql
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0005_moderation.sql
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0006_twitch.sql
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0007_push.sql
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0008_sabotage_cooldown.sql
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0009_payment_refunds.sql
npx wrangler d1 execute dontletitdie-online-db --remote --file=./migrations/0010_seasons.sql
```

`0001` creates `site_state` (singleton `id = 1`), `saviors` and `battle_events` (`payment_id UNIQUE`) and is
idempotent. `0002` adds the launch pause; run it once (a second run fails harmlessly with "duplicate column name").

### Contact form messages

`/contact` saves messages to the `contact_messages` table (with a honeypot, a fill-time check and a per-IP limit
of 3 messages per 10 minutes). Read them with:

```bash
npm run messages                  # unread, newest first
npm run messages -- --all         # the latest 50
npm run messages -- --mark-read   # show unread, then mark them read
```

**Email alerts (optional, free):** create a [Resend](https://resend.com) account with the address that should
receive alerts, create an API key, then set two Pages secrets and redeploy:

```bash
P="--project-name dontletitdie-online"
npx wrangler pages secret put RESEND_API_KEY     $P   # re_…
npx wrangler pages secret put CONTACT_NOTIFY_TO  $P   # the email address of your Resend account
```

Alerts come from Resend's shared test sender, which can only deliver to your Resend account's own address. To send
from your domain or to other addresses, verify `dontletitdie.online` in Resend (Domains → Add, then add its DNS
records in Cloudflare) and set `CONTACT_NOTIFY_FROM`, e.g. `dontletitdie.online <alerts@dontletitdie.online>`.
Each alert's Reply-To is the visitor, so replying answers them directly. If sending fails, the message is still saved.

### Launch list ("Notify me when it starts")

While the clock is paused, the home page shows an email sign-up under the clock. Addresses go to the `waitlist`
table (`POST /api/waitlist`, with a honeypot, a minimum time on the page and 5 tries per IP per 10 minutes). A
`?ref=` on the visitor's link is stored with the address, so you can see which posts brought people in.

Above the form, a progress card shows "N / 100 joined" and the spots left. The goal is `PUBLIC_WAITLIST_GOAL`
(a Pages variable, default 100). The count is in `/api/state` as `waitlistCount` / `waitlistGoal` (counted only
while the clock is paused; `null` once it runs) and updates instantly after a sign-up, which returns the new count,
the visitor's place in line and whether they were already on the list. Reaching the goal does **not** start the
clock by itself: run `npm run clock:start` when you're ready.

```bash
npm run waitlist                  # how many signed up, plus the latest 20
npm run waitlist -- --csv         # also save every address to waitlist.csv
npm run waitlist -- --clear       # delete them all, once the launch email has gone out
```

To send the launch email, verify `dontletitdie.online` in Resend (the shared test sender only reaches your own
address), import `waitlist.csv` under Audiences, and send a Broadcast. The privacy policy (`/privacy`) promises one
email and deletion afterwards.

### Web push notifications

Visitors can turn on browser notifications with the bell in the header, or with "Or get a browser notification when it
starts" under the launch-list form. They get:

| Alert | When | Sent once |
| --- | --- | --- |
| ⏱️ The clock is live! | the first minute after `npm run clock:start` | ever |
| 💣 Under 5 minutes left | the clock drops below 5:00 | per savior's reign |
| 🚨 Under 2 minutes left | the clock drops below 2:00 | per savior's reign |
| ☠️ It died | the clock hits zero | ever |

A buyer who ticks **"Notify me if someone takes my spot"** in the save modal also gets personal alerts when they're
dethroned (`👑 @x took your spot`) or sabotaged while they hold the spotlight. Those go straight from the payment webhook.

How it works: `public/sw.js` shows the notifications. `src/lib/webpush.ts` encrypts each message (RFC 8291) and signs a
VAPID token (RFC 8292) with Web Crypto, so no Node packages are needed. Subscriptions live in `push_subscriptions`
(only Google, Mozilla, Apple and Microsoft push endpoints are accepted). Pages has no cron, so a 10-line Worker in
`workers/push-cron/` calls `POST /api/push/tick` every minute with a shared secret. Each call queues any alert that is
due and sends one batch of 25; the Worker calls again while there's more. Dead subscriptions (404/410) are removed
automatically. On iPhone and iPad, web push only works after the visitor adds the site to the Home Screen; the bell
explains that.

Setup, once:

```bash
npm run push:keys      # prints VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and PUSH_CRON_SECRET
```

1. Add all three to the Pages project as **secrets** (optional: `VAPID_SUBJECT`, default
   `mailto:support@dontletitdie.online`). They must be the encrypted "Secret" type even though the public key isn't
   secret: this project has a `wrangler.toml`, so Pages ignores (and removes) plain-text variables set in the dashboard
   or API. Never change the VAPID keys later: every existing subscriber would be lost.
2. Apply `migrations/0007_push.sql`.
3. Deploy the cron Worker and give it the same `PUSH_CRON_SECRET`:
   ```bash
   npm run push:cron:deploy
   npx wrangler secret put PUSH_CRON_SECRET --config workers/push-cron/wrangler.toml
   ```

Until the keys are set, the bell and checkbox stay hidden. Check on it with
`curl -X POST -H "Authorization: Bearer $PUSH_CRON_SECRET" https://dontletitdie.online/api/push/tick`
(returns the subscriber count and anything sent).

### Live link previews

The home page's preview image (`og:image`) shows the clock as it is when the link is shared: "starting soon",
minutes left, or "died". The 22 images are pre-rendered in `public/og/live/` by `node scripts/og/live.mjs`
(Playwright + Pillow); `src/lib/og.ts` picks one. Share buttons add `?t=<minute>` to the link so link-preview caches
(X, Facebook, WhatsApp, Discord) fetch a fresh one instead of reusing an old preview.

### Controlling the clock

| Command                  | What it does                                                                 |
| ------------------------ | ---------------------------------------------------------------------------- |
| `npm run clock:hold`     | Freeze at 60:00 and unlock. Use before launch and while payments are down.   |
| `npm run clock:start`    | Start (or resume) the countdown. At launch this opens Season 1, frozen at 60:00 until the first save. |
| `npm run clock:pause`    | Freeze at the current remaining time.                                        |
| `npm run clock:status`   | Show the season and whether it's running, paused, waiting or over.            |

While paused, the clock shows "Clock starts soon", the buttons are disabled, checkout is refused, webhook payments
are not applied, and the clock can never lock. Add `-- --local` to act on the local database.

### 3. Configure Dodo Payments

1. **Products → Create** three one-time products: **$2** (Reset), **$10** (Mega Savior), **$1** (Sabotage).
2. **Developer → Webhooks → Add endpoint**
   - URL: **`https://dontletitdie.online/api/webhooks/dodo`**
   - Event: `payment.succeeded`
3. Create the Pages project once (step 4), then set every value as a Pages secret. `wrangler.toml` has no
   `[vars]` block, and Pages treats `wrangler.toml` as the source of truth, so dashboard variables won't apply.

```bash
P="--project-name dontletitdie-online"
npx wrangler pages secret put DODO_PAYMENTS_API_KEY        $P
npx wrangler pages secret put DODO_PAYMENTS_WEBHOOK_SECRET $P   # whsec_…
npx wrangler pages secret put DODO_PAYMENTS_ENVIRONMENT    $P   # test_mode → live_mode at launch
npx wrangler pages secret put DODO_PRODUCT_ID_SAVE         $P
npx wrangler pages secret put DODO_PRODUCT_ID_MEGA         $P
npx wrangler pages secret put DODO_PRODUCT_ID_SABOTAGE     $P
# optional — defaults to https://dontletitdie.online
npx wrangler pages secret put PUBLIC_APP_URL               $P
```

Until all five Dodo values are set, the deployed site runs in Demo Mode.

### 4. Deploy to Cloudflare Pages

**Option A: CLI**

```bash
npm run deploy           # astro build && wrangler pages deploy ./dist
```

**Option B: GitHub (auto-deploy on push).** In Cloudflare dashboard → **Workers & Pages → Create → Pages →
Connect to Git**, pick this repo, then:
- Framework preset: **Astro**
- Build command: `npm run build`
- Output directory: `dist`

Bindings and vars come from `wrangler.toml`, which is the source of truth for Pages.

### 5. Custom domain + Search Console

1. Pages project → **Custom domains → Set up a custom domain** → `dontletitdie.online` (and `www`, which you can
   redirect). DNS and TLS are automatic when the domain is on Cloudflare.
2. Make a $2 test purchase in test mode. The clock resets on every open tab within about 3 seconds, and the share
   card opens on return.
3. [Google Search Console](https://search.google.com/search-console) → add the `dontletitdie.online` domain
   property → **Sitemaps** → submit **`https://dontletitdie.online/sitemap.xml`**.

### 🛡️ Protection (also free)

- **Security → Bots → Bot Fight Mode: On**
- **Security → WAF → Rate limiting rules** (1 free rule): e.g. `/api/checkout` at 10 requests per 10s per IP.
  The app also has a per-isolate limiter as a backstop.
- **Under Attack Mode** during abuse spikes. Dodo webhooks still pass, because they are signature-verified
  server-to-server calls.

---

## 🧠 Architecture

### Server-synced clock without WebSockets

- `site_state.expires_at_ms` is the single source of truth.
- The page is SSR'd at the edge with `serverNowMs`. The client derives its offset from navigation timing, then
  refines it on every poll: `serverNowMs − receive time` is a lower bound (an edge-cached response can only be
  older), so the max over a sliding window converges on the true offset.
- The local clock renders `MM:SS.d` at 20 Hz from that offset.
- Clients poll `GET /api/state` every **3s**, and every **1.5s when 20s or less remain**. Polling pauses in
  background tabs.
- New `battle_events` trigger the shockwave, confetti or screen shake on every screen. Increases in reaction
  counts become floating emojis, so everyone sees the crowd.

### Fits inside the free D1 quota

| Path            | Cost per request                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| `/api/state`    | 1s **Cache API micro-cache per colo**, so most watchers never reach the Worker's D1 call             |
| D1 reads        | Isolate memo keyed on `updated_at_ms`: a typical poll reads **1 row**; savior, top-3 and log are re-read only after a change |
| `/api/react`    | Client batches every 5s; the server aggregates per isolate and writes **at most every 5s per isolate** |
| Payments        | One atomic `db.batch()` per webhook                                                                  |

### Payments: the only path that mutates the clock

```
Save modal ─► POST /api/checkout ─► strict validation + URL allowlist ─► Dodo checkout session (metadata)
                                                                              │
   Dodo ─► POST /api/webhooks/dodo ◄──────────────────────────────────────────┘
            1. Standard Webhooks HMAC-SHA256 via crypto.subtle (webhook-id/-timestamp/-signature)
            2. ±5 minute timestamp window (replay protection)
            3. purchased product_id decides save/mega/sabotage; metadata re-validated
            4. ONE atomic D1 batch:
               season transitions → INSERT OR IGNORE event (only if the clock can take it)
               → every later statement guarded on that new event row existing
```

- **Idempotent:** `payment_id UNIQUE` plus `INSERT OR IGNORE`, so a retried webhook changes nothing.
- **Panic floor:** sabotage applies only when more than 10s remain, and clamps to
  `MAX(expires − 5 min, now + 10 s)`.
- **Season over:** a webhook after `00:00` never overwrites the season's Final Savior. The payment is refunded
  automatically (see Automatic refunds).
- **Never from redirects:** `/?saved=1` only opens the share card, which waits for the webhook-applied event.
- `/api/checkout` refuses to sell while a season is over, and refuses sabotages before a season has started.

### URL safety

Profile links must be `https://` on `youtube.com`, `youtu.be`, `twitch.tv`, `instagram.com`, `x.com`, `twitter.com` or
`tiktok.com`, and must match the chosen platform. Credentials, ports, fragments and tracking params are stripped;
only YouTube's `v` is kept. `/go/[id]` atomically increments `clicks` (D1 `RETURNING`) and 302s to the
re-validated URL. Creator links carry `rel="noopener noreferrer ugc"`.

### SEO

- `/`, `/rules` and `/savior/[id]` are fully **server-rendered from D1**. Each has semantic HTML with a single
  `<h1>`, plus a dynamic `<title>`/description, canonical, Open Graph and X `summary_large_image` tags.
- JSON-LD: `WebApplication` + `FAQPage` on `/`, `ProfilePage` + `Person` on `/savior/[id]`.
- `/robots.txt` allows `/`, `/rules` and `/savior/`, disallows `/api/` and `/go/`.
  `/sitemap.xml` is generated from D1 and lists every public savior.
- The optional featured video can come from any platform: a YouTube video or Short, TikTok video, Instagram reel or post,
  X post, or Twitch clip, VOD or live channel. `src/lib/video.ts` reduces the link to a validated reference such as
  `tiktok:7234…` (column `video_ref`) and rebuilds the official embed URL from it. `VideoEmbed` is a **click-to-load
  facade** (a YouTube thumbnail or a branded card), so no third-party player loads until a visitor clicks.
- **Savior profile pages** (`/savior/[id]`) give every creator a permanent, indexable page to link from bios and
  video descriptions.

---

## 🏁 Seasons

A dead clock no longer ends the site. Each season moves through three states:

| State | `site_state` | What visitors see |
|---|---|---|
| **Waiting** | `is_locked = 0`, `season_started_at_ms IS NULL` | Clock frozen at 60:00, "Season N starts with the first save". Saves allowed; sabotage disabled. |
| **Running** | `is_locked = 0`, `season_started_at_ms` set | The normal game. |
| **Over** | `is_locked = 1`, `next_season_at_ms` set | 00:00, the season's Final Savior, "Season N+1 opens in 29:12". No purchases. |

- **The first save starts a season** (`season_started_at_ms`), so an empty season can't die every hour.
- **At 00:00** the season is over. `next_season_at_ms = expires_at_ms + SEASON_BREAK_MS` (30 minutes, in
  `src/lib/types.ts`).
- **When the break ends** the season is archived into `seasons` (dates, totals, closest save, Final Savior) and the
  next one opens. Counters, reactions and the spotlight reset; saviors and battle events keep their `season`.
  The Hall of Fame (longest survivors) stays all-time.
- **No timer needed.** Transitions happen on the next read, checkout, webhook or push cron tick, each as one guarded
  D1 batch, so they run exactly once. A site nobody visits for hours ends one season and opens the next in a single step.
- **Push:** "Season N is over" once per season; "Season N is open" when the next one opens (Season 1 keeps the
  launch alert).
- **Profiles:** `/savior/[id]` shows "Season N Final Savior" for final saviors, forever.

## 💸 Automatic refunds

A buyer can pay while the clock dies (they opened checkout at 00:30 and paid a minute later). The
webhook can't apply that payment, so it **refunds it automatically** through Dodo (`POST /refunds`, full
amount) instead of leaving the buyer charged for nothing. The same happens if the checkout details
fail validation when the payment lands.

- **Never twice.** One `payment_refunds` row per payment, and the Dodo call carries the idempotency key
  `dlid-refund-<payment_id>`. Once a payment is being refunded, a webhook retry never applies it, even
  if the clock has come back.
- **Retries.** If Dodo is down (network error, 5xx, 429) the webhook answers 500 and Dodo retries it
  later. If Dodo refuses (another 4xx) the row is marked `error` and the logs say "refund manually".
- **Only our products.** A payment for a product that isn't one of the three `DODO_PRODUCT_ID_*` is
  never refunded automatically.
- **The buyer is told.** Each checkout gets a random `ref`, kept in Dodo metadata and the return URL
  (`&r=`). The return page asks `/api/payment-status?r=` and shows "Too late! We've refunded your $2
  automatically", or tells them to contact support if the automatic refund failed.
- **Dodo dashboard:** make sure the webhook endpoint is subscribed to `refund.succeeded` and
  `refund.failed` (on top of `payment.succeeded`), and that the API key is allowed to create refunds.

Refunds that need a person:

```bash
npx wrangler d1 execute dontletitdie-online-db --remote --command \
  "SELECT payment_id, kind, reason, status, error, datetime(created_at_ms/1000,'unixepoch') AS at FROM payment_refunds WHERE status IN ('error','failed','requesting') ORDER BY created_at_ms DESC"
```

## 📈 Checkout funnel (Google Tag Manager)

The site pushes these events to `window.dataLayer` (GA4's recommended e-commerce names where one fits):

| Event | When | Fields |
|---|---|---|
| `view_item` | a Save / Mega / Sabotage modal opens | `tier`, `ecommerce` |
| `checkout_submit` | pay pressed, form valid | `tier` |
| `checkout_error` | server refused | `tier`, `reason` (validation, cooldown, rate_limit, clock, server, network), `http_status` |
| `begin_checkout` | opening Dodo's checkout | `tier`, `ecommerce` |
| `checkout_overlay_open` | checkout shown as an overlay on the site | `tier` |
| `checkout_overlay_closed` | buyer closed the overlay without paying | `tier` |
| `purchase` | back from Dodo and the payment shows on the clock | `tier`, `ecommerce.transaction_id` (the checkout ref) |
| `refund` | back from Dodo, payment was auto-refunded | `tier`, `ecommerce.transaction_id` |
| `checkout_return_unconfirmed` | back from Dodo, not confirmed within 30 s | `tier` |
| `share` | someone shared (see *Sharing & referrals*) | `method` (native, x, whatsapp, telegram, facebook, reddit, copy), `content_type` (clock, rally, flex, savior) |

`tier` is `save`, `mega` or `sabotage`; `ecommerce.value` is the price in USD. Nothing personal is sent.

**To see them in GA4**, in GTM:
1. *Triggers → New → Custom Event*, event name
   `view_item|checkout_submit|checkout_error|begin_checkout|checkout_overlay_open|checkout_overlay_closed|purchase|refund|checkout_return_unconfirmed|share`,
   tick **Use regex matching**.
2. *Variables → New → Data Layer Variable* for `tier`, `reason`, `http_status`, `method` and `content_type`.
3. *Tags → New → Google Analytics: GA4 Event*, your measurement ID, event name `{{Event}}`, under
   *More settings → Ecommerce* tick **Send Ecommerce data** (source: Data Layer), add `tier`, `reason`,
   `http_status`, `method` and `content_type` as event parameters, and fire it on the trigger from step 1. Publish.
4. In GA4, *Explore → Funnel exploration*: `view_item → checkout_submit → begin_checkout → purchase`.

`purchase` is counted when the buyer comes back to the site; someone who pays and closes the tab is
missing from GA4, so use Dodo or the `saviors` table for exact revenue.

## 📣 Sharing & referrals

Something to do for visitors who don't pay:
- **Share the clock**: under the reactions. Phones get their native share sheet; desktops get X,
  WhatsApp, Telegram, Facebook, Reddit and Copy link. The post text follows the clock (ticking,
  waiting for the first save, season over, starting soon).
- **Rally your followers**: a pulsing red button that appears only while the clock has under a
  minute left, with an urgent "somebody save it" post.
- **Savior referral links**: every link a savior shares (flex card, savior page, X post) carries
  `?via=`, a bare `?via` on their own page. A visitor who arrives through one is counted once per
  browser (`saviors.referred_visits`, via `POST /api/ref`, rate-limited per IP) and remembered for 7
  days. If that visitor then saves the clock, the savior gets `referred_saves + 1` and the
  📣 **Recruiter** badge. Self-referrals (same handle) and sabotages don't count, and the
  `?via` is stripped from the address bar so it isn't copied on. Canonical URLs never carry it.

Needs migration `0011_referrals.sql`.

## ⚡ Fast checkout

Pressing pay opens Dodo's checkout **as an overlay on the clock page** (the `dodopayments-checkout` SDK,
loaded only when a modal opens), so the buyer never loses sight of the timer. Each session is created
with `redirect_immediately` (no "payment successful" interstitial), discount codes off, the dark theme
and a `cancel_url` back to the site.

Fallbacks, so a payment is never blocked by the speed-ups:
- if the SDK fails to load or the overlay reports an error before it opens, the browser goes to the
  hosted checkout page instead (the old flow);
- if Dodo refuses the extra session settings (400/422), the session is created again without them.

After paying, the overlay sends the buyer to the same return URL as before, so confirmation, refunds and
the `purchase` event work unchanged.

## ⏳ Sabotage cooldown

Each person can buy a $1 sabotage once every `SABOTAGE_COOLDOWN_SECONDS` (default **180**), so nobody can drain a
creator's spotlight with rapid-fire or scripted sabotages.

- **Checked before payment.** `/api/checkout` checks and claims the cooldown after every other check and *before* it
  creates the Dodo checkout session, so a user on cooldown is never charged. While it runs the endpoint answers
  `429 { "error": "Sabotage cooldown active", "retryAfterSeconds": N }` with a `Retry-After` header.
- **Who is "a person".** Two keys, each `HMAC-SHA256(secret, …)`: the client IP, and a random browser id from
  `localStorage`. Either on cooldown blocks. The secret is `COOLDOWN_SALT` if set, else the Dodo webhook secret, so
  the `sabotage_cooldowns` table holds no IP addresses and can't be reversed into them. Expired rows are deleted as
  new ones arrive.
- **Atomic.** The claim is a conditional upsert in one D1 transaction, so parallel tabs can't all get through. If Dodo
  can't create the session, the claim is released. When the payment lands, the webhook moves the cooldown to the
  moment the sabotage was applied (after its signature check, and without changing its response).
- **UI.** The Shave button shows "On cooldown 2m 45s" and is disabled; the end time is kept in `localStorage` so it
  survives a refresh. The server stays the source of truth.

Note: the cooldown starts when the checkout opens, so someone who abandons a sabotage checkout waits out the
cooldown before trying again. Visitors behind one shared IP (an office, some mobile networks) share the IP key.

## 🏅 Creator rewards

- **Savior Reward pill** (`src/components/RewardBadge.tsx`) under the clock's buttons: tapping it scrolls to the
  spotlight; the chevron (or hovering on desktop) lists what $2 and $10 get, with buttons that open the save modal.
- **Status badges** (`src/lib/badges.ts`), all computed from existing columns, no migration:
  🚀 Early Pioneer (first 100 saviors), ⚡ Clutch Save (saved with under 01:00 left), ⏳ Full Hour Survivor
  (held the spotlight for 60:00), 👑 Mega Savior ($10 save). The pioneer flag comes from an uncorrelated subquery in
  `SAVIOR_COLS` (the 100th savior's claim time), so it reads at most 100 index rows per query.
  Badges show on the live spotlight card, the Hall of Fame podium and `/savior/[id]` (earned and still locked).
- **Hall of Fame** entries link to each creator's `/savior/[id]` page.
- **Share card** on `/savior/[id]`: hold time, clicks sent, save time and badges as text ready for YouTube Community,
  X or Discord. "Share card" opens the phone's share sheet; on desktop it copies, as does "Copy card".

## 🧹 Moderation

Public policy: `/moderation` (linked from the footer, `/rules` and both checkout windows).

**Before checkout** (`src/lib/moderation.ts`, called by `/api/checkout` before any Dodo session):
the buyer must tick "I agree to the Listing Moderation Policy" (`agreePolicy: true`); links must be `https://` on
youtube.com, youtu.be, twitch.tv, tiktok.com, instagram.com, x.com or twitter.com, never a shortener or link-in-bio page; and the
name, handle and message/taunt are checked for embedded links or emails and a prohibited-terms filter (adult,
gambling, scams, hate, fake engagement). Failures return `400` with the reason and nothing is charged.

**Reports:** the Report button on the spotlight and on battle-log entries posts to `/api/report`
(`moderation_reports` table, `migrations/0005_moderation.sql`). Each report emails `CONTACT_NOTIFY_TO` if Resend is
set up, so you can keep the 24-hour review promise.

**Admin:** set a Pages secret `ADMIN_MODERATION_SECRET` (16+ characters), redeploy, then sign in at
`/admin/moderation` to see open reports (oldest first) and 1-click hide, unhide or dismiss any savior or battle-log
entry. Hiding a save hides its battle-log entry too. Scripts can call the API directly:

```bash
curl -X POST https://dontletitdie.online/api/admin/moderate -H "Authorization: Bearer $ADMIN_MODERATION_SECRET" \
  -H "Content-Type: application/json" -d '{"action":"hide","targetType":"savior","targetId":"<id>"}'
```

Hidden rows vanish from the homepage, profile pages, the sitemap and `/go/` redirects straight away.

---

## 📁 Structure

```
migrations/0001_init.sql        D1 schema
migrations/0002_pause.sql       launch pause column
migrations/0003_contact.sql     contact form messages
migrations/0004_waitlist.sql    launch list
migrations/0005_moderation.sql  community reports
migrations/0006_twitch.sql      adds Twitch to the allowed platforms and the video_ref column
migrations/0007_push.sql        web push subscriptions, spotlight owners, alert queue
migrations/0008_sabotage_cooldown.sql  per-user $1 sabotage cooldown
migrations/0009_payment_refunds.sql    automatic refunds for payments that can't be applied
src/lib/refunds.ts              auto-refund via Dodo (idempotent), refund webhooks, buyer status
src/pages/api/payment-status.ts lets the return page say "you were refunded"
src/lib/track.ts                checkout funnel events for Google Tag Manager
migrations/0010_seasons.sql     seasons: archive table, season columns
src/components/SeasonsArchive.tsx  "Past seasons" list on the home page
src/lib/cooldown.ts             sabotage cooldown: hashed keys, atomic claim, release, webhook update
src/lib/sabotage-cooldown.ts    browser side: localStorage end time, countdown hook
public/sw.js                    service worker: shows push notifications
src/lib/webpush.ts              Web Push encryption + VAPID signing (Web Crypto)
src/lib/push.ts                 subscriptions, clock alerts, batched sending
src/lib/push-client.ts          browser side: permission, subscribe, unsubscribe
src/pages/api/push/             config, subscribe, unsubscribe, tick
workers/push-cron/              Worker that calls /api/push/tick every minute
scripts/push-keys.mjs           generates the VAPID keys and cron secret
src/pages/contact.astro         contact form (no JavaScript needed)
scripts/messages.mjs            read contact form messages
scripts/waitlist.mjs            launch list: count, export, clear
scripts/og/live.mjs             renders the live link-preview images
src/lib/og.ts                   picks the live preview image
src/lib/waitlist.ts             launch list sign-ups
src/lib/notify.ts               email alert for new messages (Resend)
scripts/clock.mjs               hold / start / pause / status for the clock
wrangler.toml                   Pages config + D1 binding (DB)
src/pages/index.astro           SSR homepage (React island + static FAQ)
src/pages/rules.astro           rules page
src/pages/savior/[id].astro     programmatic creator profile pages
src/pages/robots.txt.ts         robots
src/pages/sitemap.xml.ts        dynamic sitemap from D1
src/pages/api/state.ts          live state (edge micro-cached)
src/pages/api/checkout.ts       validation + Dodo checkout session
src/pages/api/react.ts          batched crowd reactions
src/pages/api/webhooks/dodo.ts  signature-verified, atomic state mutation
src/pages/go/[id].ts            click tracking + 302
src/lib/db.ts                   all D1 queries and payment batches
src/lib/webhook.ts              Standard Webhooks verify (Web Crypto)
src/components/                 Experience (orchestrator), CountdownStage, SaviorSpotlight, HallOfFame,
                                StatsStrip, BattleLog, Save/Sabotage/Share modals, VideoEmbed, …
```

## Scripts

| Command                     | What it does                                         |
| --------------------------- | ---------------------------------------------------- |
| `npm run dev`               | Astro dev server (Demo Mode unless keys are set)     |
| `npx astro check`           | type-check `.astro` + `.ts(x)`                       |
| `npm run build`             | production build → `dist/`                           |
| `npm run preview`           | serve `dist/` on the real Workers runtime (wrangler) |
| `npm run db:migrate:local`  | apply the migration to the local D1                  |
| `npm run db:migrate:remote` | apply the migration to production D1                 |
| `npm run deploy`            | build + `wrangler pages deploy`                      |
| `npm run clock:hold`/`start`/`pause`/`status` | control the production clock (see above) |
| `npm run push:keys`         | generate web push keys and the cron secret           |
| `npm run push:cron:deploy`  | deploy the every-minute push cron Worker             |

To test live mode locally: copy `.dev.vars.example` to `.dev.vars`, fill in test-mode Dodo values, run
`npm run db:migrate:local`, then `npm run build && npm run preview`.

Spotlight placements are digital and ephemeral. Publish clear terms and a refund policy before you go live.
