// Static checks for blog posts, run before every publish:  node scripts/blog-check.mjs
// Fails (exit 1) on anything that would hurt SEO or accuracy; the content schema in src/content.config.ts
// covers field lengths and types at build time.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "src/content/blog");
const PAGES = ["/", "/rules", "/creators", "/moderation", "/terms", "/refund", "/privacy", "/contact", "/blog", "/blog/rss.xml", "/author/jayesh-shewale"];
const MIN_WORDS = 800;

const posts = readdirSync(dir)
  .filter((f) => f.endsWith(".md"))
  .map((f) => {
    const raw = readFileSync(join(dir, f), "utf8");
    const [, fm = "", body = ""] = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/) ?? [];
    const field = (k) => fm.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, "m"))?.[1];
    return { slug: f.replace(/\.md$/, ""), fm, body, field };
  });
const slugs = new Set(posts.map((p) => p.slug));
const errors = [];
const warn = [];
const seen = { title: new Map(), keyword: new Map() };

for (const p of posts) {
  const e = (m) => errors.push(`${p.slug}: ${m}`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) e("slug must be lowercase-words-with-hyphens");
  const published = new Date(p.field("published"));
  if (isNaN(published)) e("published is not a date");
  else if (published.getTime() > Date.now()) warn.push(`${p.slug}: published is in the future, so it stays hidden until ${published.toISOString()}`);
  for (const k of ["title", "keyword"]) {
    const v = (p.field(k) ?? "").toLowerCase();
    if (seen[k].has(v)) e(`same ${k} as ${seen[k].get(v)}`);
    seen[k].set(v, p.slug);
  }
  for (const suffix of ["", "-4x3", "-1x1"])
    if (!existsSync(join(root, "public/blog", `${p.slug}${suffix}.jpg`))) e(`thumbnail ${p.slug}${suffix}.jpg missing: run node scripts/blog-thumbs.mjs`);
  const takeaways = (p.fm.match(/^takeaways:\n((?:\s+- .*\n?)+)/m)?.[1].match(/^\s+- /gm) ?? []).length;
  if (takeaways < 3 || takeaways > 5) e(`${takeaways} key takeaways (need 3–5)`);
  const words = p.body.replace(/<[^>]+>/g, " ").replace(/\]\([^)]*\)/g, "]").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  if (words < MIN_WORDS) e(`only ${words} words in the body (minimum ${MIN_WORDS})`);
  if (!/^## /m.test(p.body)) e("no ## headings (the table of contents is built from them)");
  if (/^# /m.test(p.body)) e("uses a # heading in the body: the page already has the <h1>");
  const faqCount = (p.fm.match(/^\s+- q: /gm) ?? []).length;
  if (faqCount < 3) e(`only ${faqCount} FAQ entries (need 3–8)`);
  for (const [, href] of p.body.matchAll(/\]\((\/[^)\s#]*)(?:#[^)]*)?\)/g)) {
    const path = href.replace(/\/$/, "") || "/";
    if (path.startsWith("/blog/") && path !== "/blog/rss.xml") {
      if (!slugs.has(path.slice(6))) e(`links to a post that doesn't exist: ${href}`);
    } else if (!PAGES.includes(path) && !path.startsWith("/savior/")) e(`internal link to an unknown page: ${href}`);
  }
  const internal = [...p.body.matchAll(/\]\(\/[^)]*\)/g)].length;
  if (internal < 3) e(`only ${internal} internal links (need 3+)`);
  if (/\b(TODO|TBD|lorem ipsum|\[YOUR_)/i.test(p.body + p.fm)) e("placeholder text left in");
}

for (const w of warn) console.warn("warn:", w);
if (errors.length) {
  for (const m of errors) console.error("error:", m);
  console.error(`\n${errors.length} problem(s) in ${posts.length} posts.`);
  process.exit(1);
}
console.log(`OK: ${posts.length} posts checked.`);
