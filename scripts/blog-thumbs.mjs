// Renders a 1200×630 thumbnail (also used as og:image) for every blog post that doesn't have one yet:
//   node scripts/blog-thumbs.mjs           # only missing thumbnails
//   node scripts/blog-thumbs.mjs --all     # re-render every thumbnail
//   node scripts/blog-thumbs.mjs <slug>    # one post
// Reads thumbTitle / thumbIcon / thumbAccent from each post's frontmatter and writes public/blog/<slug>.jpg.
// Needs Playwright with Chromium (and an emoji font, e.g. Noto Color Emoji) on the machine that runs it.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const POSTS = join(root, "src/content/blog");
const OUT = join(root, "public/blog");
const font = (pkg, file) => pathToFileURL(join(root, "node_modules", pkg, "files", file)).href;

const ACCENTS = {
  emerald: { main: "#34d399", glow: "16,185,129", clock: "60:00" },
  crimson: { main: "#f87171", glow: "239,68,68", clock: "−05:00" },
  gold: { main: "#fbbf24", glow: "245,158,11", clock: "00:10" },
  sky: { main: "#38bdf8", glow: "14,165,233", clock: "60:00" },
  violet: { main: "#a78bfa", glow: "139,92,246", clock: "60:00" },
};

function frontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const get = (k) => {
    const line = m[1].match(new RegExp(`^${k}:\\s*(.+)$`, "m"));
    return line ? line[1].trim().replace(/^"(.*)"$/, "$1").replace(/\\"/g, '"') : undefined;
  };
  return { title: get("thumbTitle"), icon: get("thumbIcon"), accent: get("thumbAccent") ?? "emerald", tags: get("tags") };
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function html({ title, icon, accent, tag }) {
  const a = ACCENTS[accent] ?? ACCENTS.emerald;
  const logo = pathToFileURL(join(root, "public/logo.svg")).href;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:"SG";font-weight:700;src:url(${font("@fontsource/space-grotesk", "space-grotesk-latin-700-normal.woff2")})}
@font-face{font-family:"SG";font-weight:500;src:url(${font("@fontsource/space-grotesk", "space-grotesk-latin-500-normal.woff2")})}
@font-face{font-family:"JB";font-weight:800;src:url(${font("@fontsource/jetbrains-mono", "jetbrains-mono-latin-800-normal.woff2")})}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:#05070D;font-family:"SG",sans-serif;color:#fff;position:relative}
.bg{position:absolute;inset:0;background:
 radial-gradient(700px 480px at 88% 40%,rgba(${a.glow},.30),transparent 70%),
 radial-gradient(600px 400px at 0% 110%,rgba(${a.glow},.14),transparent 70%)}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1.2px,transparent 1.3px);background-size:26px 26px;mask-image:linear-gradient(90deg,#000 0%,rgba(0,0,0,.35) 100%)}
.frame{position:absolute;inset:22px;border:1px solid rgba(255,255,255,.08);border-radius:28px}
.left{position:absolute;left:72px;top:64px;bottom:64px;width:640px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:14px;font-weight:700;font-size:26px;letter-spacing:-.02em}
.brand img{width:54px;height:54px}
.brand span{color:#94a3b8;font-weight:500}
.tag{margin-top:auto;align-self:flex-start;font-family:"JB";font-size:17px;letter-spacing:.18em;text-transform:uppercase;color:${a.main};border:1.5px solid ${a.main}66;background:${a.main}14;padding:8px 16px;border-radius:999px}
h1{margin-top:22px;font-size:70px;line-height:1.02;letter-spacing:-.045em;font-weight:700;text-wrap:balance}
.right{position:absolute;right:70px;top:0;bottom:0;width:380px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px}
.icon{font-size:190px;line-height:1;filter:drop-shadow(0 18px 50px rgba(${a.glow},.55))}
.clock{font-family:"JB";font-weight:800;font-size:74px;letter-spacing:-.02em;color:#fef3c7;padding:10px 28px;border-radius:24px;background:rgba(255,255,255,.04);border:1.5px solid rgba(255,255,255,.12);text-shadow:0 0 28px rgba(${a.glow},.9),0 0 6px rgba(${a.glow},.8)}
</style></head><body><div class="bg"></div><div class="dots"></div><div class="frame"></div>
<div class="left"><div class="brand"><img src="${logo}" alt=""><div>Dontletitdie <span>· blog</span></div></div>
<div class="tag">${esc(tag)}</div><h1>${esc(title).replace(/(\w)-(\w)/g, "$1\u2011$2")}</h1></div>
<div class="right"><div class="icon">${icon}</div><div class="clock">${a.clock}</div></div>
</body></html>`;
}

const args = process.argv.slice(2);
const all = args.includes("--all");
const only = args.filter((x) => !x.startsWith("--"));
mkdirSync(OUT, { recursive: true });

const files = readdirSync(POSTS).filter((f) => f.endsWith(".md"));
const todo = files
  .map((f) => ({ slug: f.replace(/\.md$/, ""), fm: frontmatter(readFileSync(join(POSTS, f), "utf8")) }))
  .filter(({ slug }) => (only.length ? only.includes(slug) : all || !existsSync(join(OUT, `${slug}.jpg`))));

if (!todo.length) {
  console.log("All thumbnails exist (use --all to re-render).");
  process.exit(0);
}
// The page is loaded from a file (not setContent) so it may read the local font and logo files.
const tmp = mkdtempSync(join(tmpdir(), "blog-thumb-"));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const { slug, fm } of todo) {
  if (!fm.title || !fm.icon) {
    console.warn(`skip ${slug}: thumbTitle/thumbIcon missing`);
    continue;
  }
  const tag = (fm.tags?.match(/"([^"]+)"/) ?? [])[1] ?? "Guide";
  const file = join(tmp, `${slug}.html`);
  writeFileSync(file, html({ ...fm, tag }));
  await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const out = join(OUT, `${slug}.jpg`);
  await page.screenshot({ path: out, type: "jpeg", quality: 86 });
  console.log("wrote", out.replace(root + "/", ""));
}
await browser.close();
rmSync(tmp, { recursive: true, force: true });
