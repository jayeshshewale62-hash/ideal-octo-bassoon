import type { APIRoute } from "astro";
import { getConfig } from "@/lib/config";

// Crawler policy, decided on purpose (2026-12-12):
// - Search engines and AI search / answer bots (live search, citations, user-requested fetches): ALLOWED.
//   These are what make the site show up, with a link, in ChatGPT search, Perplexity, Claude, Copilot, etc.
// - AI training crawlers: ALLOWED too. Everything public here is marketing for the clock (rules, creators page,
//   policies, savior profiles); being known to the models helps people find it. To opt out of training later,
//   move TRAINING into a group with `Disallow: /` — search/citation bots are listed separately and stay allowed.
// Private and transactional paths (/api/, /go/ redirects, /admin/) are closed to every bot. A bot that matches a
// named group ignores the `*` group, so every group repeats the same Disallow lines.
const SEARCH_AND_ANSWER = [
  "Googlebot", "Bingbot", "DuckDuckBot", "Applebot",
  "OAI-SearchBot", "ChatGPT-User",          // OpenAI: ChatGPT search + user-requested fetches
  "PerplexityBot", "Perplexity-User",       // Perplexity
  "Claude-SearchBot", "Claude-User", "Claude-Web", // Anthropic (Claude-Web: older user-fetch agent name)
  "DuckAssistBot", "MistralAI-User",
];
const TRAINING = [
  "GPTBot",            // OpenAI training
  "ClaudeBot",         // Anthropic training
  "Google-Extended",   // Gemini training/grounding (not Google Search)
  "Applebot-Extended", // Apple Intelligence training
  "CCBot",             // Common Crawl
  "Meta-ExternalAgent",
];
const CLOSED = ["/api/", "/go/", "/admin/"];
// Spelled out for crawlers that only follow explicit Allow lines; `Allow: /` already covers them.
const PUBLIC = ["/", "/creators", "/rules", "/moderation", "/savior/", "/blog", "/author/", "/llms.txt", "/llms-full.txt"];

const group = (agents: string[], allow: boolean) =>
  [
    ...agents.map((a) => `User-agent: ${a}`),
    ...(allow ? PUBLIC.map((p) => `Allow: ${p}`) : ["Disallow: /"]),
    ...CLOSED.map((p) => `Disallow: ${p}`),
  ].join("\n");

export const GET: APIRoute = ({ locals }) => {
  const { appUrl } = getConfig(locals);
  const body = `# dontletitdie.online — the internet's 60-minute clock
# Site summary for AI tools: ${appUrl}/llms.txt

# Search engines and AI search / citation bots
${group(SEARCH_AND_ANSWER, true)}

# AI training crawlers (allowed on purpose)
${group(TRAINING, true)}

# Everyone else
${group(["*"], true)}

Sitemap: ${appUrl}/sitemap.xml
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
};
