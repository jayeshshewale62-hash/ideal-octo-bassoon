# 💣 dontletitdie.lol

**60 minutes. One clock. The whole internet.**

A real-time global countdown where creators pay **$2 to reset the clock to 60:00** and take over the homepage
spotlight, **$10 to claim the gold Mega Savior crown**, or **$1 to sabotage** and shave 5:00 off. If the clock
ever hits `00:00`, the site **locks forever** and the last savior is immortalized.

Built with Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · Framer Motion · Supabase
(Postgres + Realtime) · Dodo Payments (Merchant of Record) · canvas-confetti · Web Audio API.

---

## ⚡ Run it in 30 seconds (Demo Mode)

```bash
npm install
npm run dev
# → http://localhost:3000
```

With no environment variables (or the placeholders from `.env.example`), the app automatically runs in
**Demo Mode**. You get sample saviors, a live clock starting at `04:38.0`, simulated Save / Mega / Sabotage
checkouts, the viral share card, and a **Test 00:12** button in the header for screen-recording the
critical-to-locked sequence.

---

## 🚀 Go live in ~10 minutes

### 1. Supabase (3 min)

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query →** paste all of [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   The script is idempotent and creates:
   - `site_state` (singleton row `id = 1`), `saviors`, `battle_events` (`payment_id UNIQUE`)
   - atomic `security definer` RPCs with `FOR UPDATE` locking: `apply_save_payment`,
     `apply_sabotage_payment`, `increment_savior_clicks`, `increment_reaction`
   - RLS: public `SELECT` of non-hidden rows only; all writes and RPCs restricted to `service_role`
   - Realtime publication for `site_state`, `battle_events` and `saviors`
3. **Start the clock** when you're ready to launch:
   ```sql
   update public.site_state set expires_at = now() + interval '60 minutes', is_locked = false where id = 1;
   ```
4. **Project Settings → API**: copy the Project URL, `anon` key and `service_role` key.

### 2. Dodo Payments (4 min)

1. Create an account at [dodopayments.com](https://dodopayments.com). Start in **Test Mode**.
2. **Products → Create** three **one-time** products:
   | Product              | Price  | Env var                    |
   | -------------------- | ------ | -------------------------- |
   | Reset to 60:00       | $2.00  | `DODO_PRODUCT_ID_SAVE`     |
   | Mega Savior          | $10.00 | `DODO_PRODUCT_ID_MEGA`     |
   | Sabotage (−5:00)     | $1.00  | `DODO_PRODUCT_ID_SABOTAGE` |
3. **Developer → API Keys**: create a key → `DODO_PAYMENTS_API_KEY`.
4. **Developer → Webhooks → Add endpoint**:
   - URL: `https://YOUR-DOMAIN/api/webhooks/dodo`
   - Event: `payment.succeeded`
   - Copy the signing secret (`whsec_…`) → `DODO_PAYMENTS_WEBHOOK_SECRET`.

Dodo acts as Merchant of Record: global cards, Apple Pay and Google Pay, with VAT and sales tax handled for you.

### 3. Vercel (3 min)

1. Push this repo to GitHub → **vercel.com → Add New Project** → import it.
2. Add every variable from [`.env.example`](.env.example) under **Settings → Environment Variables**:
   ```
   NEXT_PUBLIC_SITE_URL=https://dontletitdie.lol
   NEXT_PUBLIC_SUPABASE_URL=…
   NEXT_PUBLIC_SUPABASE_ANON_KEY=…
   SUPABASE_SERVICE_ROLE_KEY=…        # server only
   DODO_PAYMENTS_API_KEY=…
   DODO_PAYMENTS_WEBHOOK_SECRET=whsec_…
   DODO_PAYMENTS_ENVIRONMENT=test_mode   # → live_mode at launch
   DODO_PRODUCT_ID_SAVE=…
   DODO_PRODUCT_ID_MEGA=…
   DODO_PRODUCT_ID_SABOTAGE=…
   ```
3. **Deploy**, then add your custom domain under **Settings → Domains**.
4. Make a $2 test purchase. The clock resets on every open tab, the battle log updates, and the share card
   opens on return. Then flip to `live_mode` with your live API key, product IDs and webhook secret.

#### 🛡️ Protect your bill and your clock

- **Spend Management** (Settings → Billing → Spend Management): set a monthly cap and enable
  *pause production deployment* when it's reached, so a viral spike or a bot flood can't surprise you.
- **Attack Challenge Mode** (Project → Firewall → *Attack Challenge Mode*): turn it on during traffic spikes
  or abuse. Browsers pass a silent challenge while bots are blocked. Webhooks from Dodo still go through
  because they are verified server-to-server requests to `/api/webhooks/dodo`. If you add custom firewall
  rules, keep that path allowed.
- Optional: in **Firewall → Rules**, add a rate limit on `/api/checkout` and `/api/react`. The app also has a
  per-instance in-memory limiter as a backstop.

---

## 🧠 How it works

### Server-synced global clock

`site_state.expires_at` is the single source of truth. The page is server-rendered with the server's `now`, and
the client derives `serverTimeOffset` from the navigation timing. It then refines the offset against
`/api/time` with 3 RTT-corrected samples, repeated every 60s and on tab focus. Every viewer renders the same
`MM:SS.d` regardless of their local clock.

### Payments: the only path that mutates state

```
Save modal ──► POST /api/checkout ──► validates + sanitizes ──► Dodo checkout session (metadata)
                                                                     │
       Dodo ──► POST /api/webhooks/dodo ◄────────────────────────────┘
                 │ 1. verify Standard Webhooks HMAC-SHA256 (webhook-id / -timestamp / -signature)
                 │ 2. reject timestamps outside ±5 minutes (replay protection)
                 │ 3. re-validate metadata, trust the purchased product ID for the kind
                 ▼ 4. apply_save_payment / apply_sabotage_payment  (FOR UPDATE, idempotent on payment_id)
         Supabase Realtime ──► every open browser: clock, spotlight, confetti / shake, battle log
```

- Client redirects (`/?saved=1`) **never** change state. They only open the share card, which polls until the
  webhook-applied event appears.
- `/api/checkout` refuses to create a session when the clock is already dead.
- **Panic floor:** a sabotage only applies when more than 10s remain, and it clamps to
  `GREATEST(expires_at − 5 min, now() + 10 s)`.
- **Lock:** if a webhook arrives when `is_locked` or `expires_at <= now()`, the RPC sets `is_locked = true`,
  banks the final savior's hold time, and returns `locked` without touching the Immortalized Final Savior.
  These payments are logged (`[webhook] payment arrived after lock`); refund them from the Dodo dashboard.

### URL safety

Profile URLs must be `https://` on `youtube.com`, `youtu.be`, `instagram.com`, `x.com`, `twitter.com` or
`tiktok.com` (including subdomains), and must match the chosen platform. Credentials, ports, fragments and
all tracking params are stripped; only YouTube's `v` is kept. Embeds use `youtube-nocookie.com/embed/<id>`
with an 11-character ID whitelist. Outbound clicks go through `/go/[saviorId]`, which atomically increments
`clicks` and 302-redirects to the re-validated URL.

### Realtime

| Feature                     | Mechanism                                                           |
| --------------------------- | ------------------------------------------------------------------- |
| Clock / stats / spotlight   | Postgres Changes on `site_state`, `saviors`                         |
| Save / Mega / Sabotage FX   | Postgres Changes `INSERT` on `battle_events` (shockwave, shake, …)  |
| Live watcher count          | Presence on `dontletitdie-room`                                     |
| Floating crowd reactions    | Broadcast on `dontletitdie-room` (+ batched counts via `/api/react`) |
| Safety net                  | `/api/state` poll every 20s while visible                           |

---

## 🧹 Moderation

```sql
update public.saviors       set is_hidden = true where handle = 'badactor';
update public.battle_events set is_hidden = true where actor_handle = 'badactor';
```

Hidden rows disappear from public reads, realtime and `/go/` redirects immediately.

---

## 📁 Structure

```
app/
  page.tsx                  server-rendered snapshot (live or demo)
  api/time                  authoritative server clock
  api/state                 live snapshot for realtime refetches
  api/checkout              validation + Dodo checkout session
  api/webhooks/dodo         signature-verified state mutation
  api/react                 batched reaction counts
  go/[saviorId]             click tracking + 302
components/                 Experience (orchestrator), CountdownStage, SaviorSpotlight, HallOfFame,
                            StatsStrip, BattleLog, Save/Sabotage/Share/Rules modals, Ambient, Header
lib/                        clock store, validation, webhook verification, Dodo client, audio synth, demo data
supabase/schema.sql         complete database
```

## Scripts

```bash
npm run dev        # local dev
npx tsc --noEmit   # type-check
npm run build      # production build
npm start          # serve the build
```

Purchases are digital, ephemeral spotlight placements. Publish clear terms and a refund policy before you
go live.
