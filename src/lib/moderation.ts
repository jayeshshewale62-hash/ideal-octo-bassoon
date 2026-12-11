/**
 * Automated listing moderation, run by /api/checkout before any payment session is created.
 * See the public policy at /moderation.
 *
 * 1. Links: HTTPS only, on the platform allowlist (validate.ts), and never a URL shortener.
 * 2. Text (name, handle, message/taunt): no embedded links or email addresses, and nothing
 *    matching the prohibited-terms filter (adult, gambling, scams, hate, fake followers).
 *
 * The filter normalizes look-alike tricks (c4s1n0, s.c.a.m, full-width letters) and matches whole
 * words, so ordinary words that merely contain a term ("Sussex", "assistant") pass.
 */
import { ALLOWED_HOSTS } from "./validate";

export const POLICY_URL = "/moderation";

export const URL_SHORTENERS = [
  "bit.ly", "bitly.com", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "rebrand.ly", "cutt.ly",
  "shorturl.at", "tiny.cc", "t.ly", "rb.gy", "s.id", "bl.ink", "lnkd.in", "trib.al", "v.gd", "shorte.st", "adf.ly",
  "linktr.ee", "beacons.ai", "lnk.to", "bio.link", "msha.ke", "taplink.cc", "carrd.co", "qrco.de", "x.gd",
] as const;

export type Category = "adult" | "gambling" | "scam" | "hate" | "fake-engagement";

const CATEGORY_TEXT: Record<Category, string> = {
  adult: "adult or explicit content",
  gambling: "gambling or betting",
  scam: "a scam, giveaway bait or phishing",
  hate: "hate speech or harassment",
  "fake-engagement": "fake followers, views or bot services",
};

/** Whole-word terms (after normalization). A trailing * matches any ending: porn* → porno, pornhub. */
const WORDS: Record<Category, string[]> = {
  adult: [
    "porn*", "xxx", "nsfw", "nude", "nudes", "nudity", "onlyfans", "fansly", "hentai", "sex", "sexting", "sexcam",
    "escort", "escorts", "hookup", "hookups", "camgirl*", "camboy*", "milf", "blowjob*", "boobs", "tits", "pussy",
    "cock", "cocks", "dildo*", "fetish*", "erotic*", "horny", "stripchat", "chaturbate", "xvideos", "xhamster",
  ],
  gambling: [
    "casino*", "gamble", "gambling", "gambler", "betting", "sportsbook*", "parlay*", "roulette", "bet365", "1xbet",
    "draftkings", "fanduel", "roobet", "rollbit", "gamdom", "csgoempire", "bovada", "betway", "stake.com", "jackpotcity",
  ],
  scam: [
    "airdrop*", "seedphrase", "giveaway-scam", "freerobux", "robuxgenerator", "freevbucks", "vbucksgenerator",
    "freenitro", "forexsignals", "cashflip", "moneyflip", "pyramid-scheme", "ponzi", "phishing", "malware", "keylogger",
  ],
  hate: [
    "nigger*", "nigga*", "faggot*", "fag", "fags", "retard", "retards", "retarded", "kike*", "spic", "spics", "chink*",
    "tranny*", "wetback*", "gook*", "beaner*", "raghead*", "towelhead*", "paki", "pakis", "coon", "coons", "dyke", "dykes",
    "kys", "heil", "1488", "nazi*",
  ],
  "fake-engagement": [
    "sub4sub", "follow4follow", "f4f", "l4l", "like4like", "smmpanel", "viewbot*", "followbot*", "botting",
  ],
};

/** Multi-word phrases (matched on word boundaries after normalization). */
const PHRASES: Record<Category, string[]> = {
  adult: ["only fans", "dick pic", "dick pics", "cam girl", "adult content", "18 plus content", "link in bio for nudes"],
  gambling: ["online casino", "free spins", "bet now", "place your bets", "sports betting"],
  scam: [
    "seed phrase", "free robux", "free vbucks", "free v bucks", "free nitro", "crypto giveaway", "double your money",
    "double your crypto", "guaranteed profit", "guaranteed returns", "investment opportunity", "claim your prize",
    "claim your reward", "verify your account", "dm for profit", "dm me to earn", "send me crypto", "wallet connect",
    "cash app flip", "make money fast", "get rich quick", "steam gift card", "gift card giveaway",
  ],
  hate: ["kill yourself", "white power", "sieg heil", "heil hitler"],
  "fake-engagement": [
    "buy followers", "buy subscribers", "buy subs", "buy views", "buy likes", "cheap followers", "cheap subscribers",
    "cheap views", "free followers", "free subscribers", "free views", "free likes", "get followers", "get subscribers",
    "smm panel", "view bot", "follow bot", "bot followers", "real followers cheap", "instant followers",
  ],
};

/** Terms also matched with every separator removed, to catch "o.n.l.y.f.a.n.s" or "c a s i n o". */
const COMPACT: Record<Category, string[]> = {
  adult: ["onlyfans", "pornhub", "fansly", "chaturbate"],
  gambling: ["onlinecasino", "sportsbook", "bet365", "1xbet"],
  scam: ["freerobux", "freevbucks", "seedphrase", "cryptogiveaway"],
  hate: ["nigger", "faggot", "heilhitler", "siegheil"],
  "fake-engagement": ["buyfollowers", "buysubscribers", "sub4sub", "follow4follow", "smmpanel"],
};

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i", "|": "i" };

/** Lowercase, strip accents/zero-width chars, undo leetspeak (but keep digits inside real terms like 1xbet). */
export function normalize(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[​-‏⁠﻿]/g, "")
    .toLowerCase();
}
function deleet(s: string): string {
  return s.replace(/[013457@$!|]/g, (c) => LEET[c] ?? c);
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const WORD_RES: [Category, RegExp][] = (Object.keys(WORDS) as Category[]).flatMap((cat) =>
  WORDS[cat].map((w): [Category, RegExp] => {
    const stem = w.endsWith("*") ? w.slice(0, -1) : w;
    const tail = w.endsWith("*") ? "[a-z0-9]*" : "";
    return [cat, new RegExp(`(?:^|[^a-z0-9])${escapeRe(stem)}${tail}(?=$|[^a-z0-9])`)];
  }),
);
const PHRASE_RES: [Category, RegExp][] = (Object.keys(PHRASES) as Category[]).flatMap((cat) =>
  PHRASES[cat].map((p): [Category, RegExp] => [
    cat,
    new RegExp(`(?:^|[^a-z0-9])${p.split(" ").map(escapeRe).join("[^a-z0-9]+")}(?=$|[^a-z0-9])`),
  ]),
);

/** Returns the first prohibited category found in the text, or null. */
export function findProhibited(text: string): Category | null {
  if (!text) return null;
  const base = normalize(text);
  // Check the text both as written (keeps "1xbet", "bet365") and with leetspeak undone ("c4s1n0").
  for (const variant of new Set([base, deleet(base)])) {
    for (const [cat, re] of WORD_RES) if (re.test(variant)) return cat;
    for (const [cat, re] of PHRASE_RES) if (re.test(variant)) return cat;
    const compact = variant.replace(/[^a-z0-9]/g, "");
    for (const cat of Object.keys(COMPACT) as Category[]) if (COMPACT[cat].some((t) => compact.includes(t))) return cat;
  }
  return null;
}

const TLDS =
  "com|net|org|io|gg|ly|co|me|xyz|link|app|tv|ru|cn|info|biz|site|online|shop|store|live|fun|club|to|cc|vip|top|win|bet|casino|click|pw|tk|ml|ga|cf|gq|lol|page|dev|ai|us|uk|in|de|fr|br|es";
const EMBEDDED_URL = new RegExp(
  [
    "https?:\\/\\/",
    "\\bwww\\s*\\.",
    // "site.com" (no spaces, so "go. To the moon" passes) or spelled out: "site (dot) com", "site dot com"
    `\\b[a-z0-9-]{2,}\\.(?:${TLDS})\\b`,
    `\\b[a-z0-9-]{2,}\\s*(?:\\(dot\\)|\\[dot\\])\\s*(?:${TLDS})\\b`,
    `\\b[a-z0-9-]{2,}\\s+dot\\s+(?:${TLDS})\\b`,
    "[a-z0-9._%+-]+@[a-z0-9-]+\\.[a-z]{2,}",
  ].join("|"),
  "i",
);

/** True if the text contains a link, a bare domain ("site.com", "site dot com") or an email address. */
export function hasEmbeddedUrl(text: string): boolean {
  return !!text && EMBEDDED_URL.test(normalize(text));
}

function hostOf(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    return new URL(raw.trim()).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return null;
  }
}
const matches = (host: string, list: readonly string[]) => list.some((d) => host === d || host.endsWith(`.${d}`));

export type ModerationResult = { ok: true } | { ok: false; error: string; field: string; reason: string };

function reject(field: string, reason: string, error: string): ModerationResult {
  return { ok: false, field, reason, error: `${error} See our Listing Moderation Policy: dontletitdie.online${POLICY_URL}` };
}

/** Link checks on the raw request, so a shortener gets a clear policy message rather than a format error. */
export function moderateLinks(body: Record<string, unknown>): ModerationResult {
  for (const field of ["profileUrl", "videoUrl", "youtubeUrl"] as const) {
    const raw = body[field];
    if (typeof raw !== "string" || !raw.trim()) continue;
    const host = hostOf(raw);
    const label = field === "profileUrl" ? "Profile link" : "Video link";
    if (host && matches(host, URL_SHORTENERS))
      return reject(field, "shortener", `${label}: URL shorteners and link-in-bio pages aren't allowed. Paste the direct link to your channel or video.`);
    if (!/^https:\/\//i.test(raw.trim()))
      return reject(field, "not-https", `${label} must start with https://.`);
    if (!host || !matches(host, ALLOWED_HOSTS))
      return reject(field, "domain", `${label} must point to YouTube, Twitch, TikTok, Instagram or X. Other sites aren't allowed.`);
  }
  return { ok: true };
}

/** Text checks on the cleaned submission. */
export function moderateText(fields: { name?: string; handle?: string; message?: string }, kind: string): ModerationResult {
  const labels: Record<string, string> = { name: "Display name", handle: "Handle", message: kind === "sabotage" ? "Taunt" : "Message" };
  for (const field of ["name", "handle", "message"] as const) {
    const value = fields[field] ?? "";
    if (!value) continue;
    // Handles may contain dots ("some.name"), so only the message and name are checked for bare domains.
    if (field !== "handle" && hasEmbeddedUrl(value))
      return reject(field, "embedded-url", `${labels[field]} can't contain links, web addresses or email addresses.`);
    const cat = findProhibited(value);
    if (cat)
      return reject(field, cat, `${labels[field]} looks like it contains ${CATEGORY_TEXT[cat]}, which isn't allowed.`);
  }
  return { ok: true };
}
