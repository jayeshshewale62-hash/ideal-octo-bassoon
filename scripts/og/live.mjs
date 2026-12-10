#!/usr/bin/env node
// Renders the live link-preview images in public/og/live/ (one per time bucket, see src/lib/og.ts).
// Needs Playwright with Chromium and Python 3 with Pillow (for palette compression):
//   node scripts/og/live.mjs
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const out = join(root, "public", "og", "live");
mkdirSync(out, { recursive: true });

// Fonts are inlined: a page made with setContent can't load file:// URLs.
const font = (pkg, file) =>
  `data:font/woff2;base64,${readFileSync(join(root, "node_modules", "@fontsource", pkg, "files", file)).toString("base64")}`;
const mark = readFileSync(join(here, "mark.svg"), "utf8").replace("<svg ", '<svg class="mark" ');

const COLORS = {
  safe: ["#d1fae5", "16,185,129", "#10b981"],
  warning: ["#fef3c7", "245,158,11", "#f59e0b"],
  critical: ["#fee2e2", "239,68,68", "#ef4444"],
  soon: ["#e0f2fe", "56,189,248", "#38bdf8"],
  dead: ["#cbd5e1", "100,116,139", "#64748b"],
};

const buckets = [
  { key: "soon", tone: "soon", label: "Starting soon", clock: "60:00", fill: 24, tag: "Get notified when it starts." },
  { key: "dead", tone: "dead", label: "It died. Locked forever.", clock: "00:00", fill: 0, tag: "The internet let it die." },
];
for (const m of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]) {
  buckets.push({
    key: `m${m}`,
    tone: m <= 1 ? "critical" : m <= 10 ? "warning" : "safe",
    label: m <= 1 ? "Seconds left. Save it!" : `Less than ${m} minutes left`,
    clock: `${String(m).padStart(2, "0")}:00`,
    fill: Math.max(1, Math.ceil((m / 60) * 24)),
    tag: m <= 10 ? "It's dying. <b>Reset it to 60:00.</b>" : "The internet's 60-minute clock. <b>Don't let it die.</b>",
  });
}

function html(b) {
  const [fg, rgb, solid] = COLORS[b.tone];
  const bar = Array.from({ length: 24 }, (_, i) => `<i${i < b.fill ? ' class="on"' : ""}></i>`).join("");
  return `<!doctype html><html><head><style>
@font-face{font-family:Mono;font-weight:800;src:url(${font("jetbrains-mono", "jetbrains-mono-latin-800-normal.woff2")})}
@font-face{font-family:Display;font-weight:700;src:url(${font("space-grotesk", "space-grotesk-latin-700-normal.woff2")})}
body{margin:0;width:1200px;height:630px;background:#05070D;overflow:hidden;color:#fff;position:relative}
.grid{position:absolute;inset:0;background-image:radial-gradient(rgba(148,163,184,.16) 1.4px,transparent 1.4px);background-size:28px 28px}
.aura{position:absolute;left:50%;top:50%;width:1300px;height:900px;transform:translate(-50%,-52%);background:radial-gradient(closest-side,rgba(${rgb},.42),rgba(${rgb},.1) 55%,transparent)}
.vig{position:absolute;inset:0;box-shadow:inset 0 0 160px 30px rgba(${rgb},.32)}
.wrap{position:relative;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center}
.brand{font-family:Mono;font-weight:800;font-size:32px;letter-spacing:.04em;display:flex;align-items:center;gap:12px}
.brand span{color:#10B981}.mark{width:80px;height:80px}
.label{margin-top:22px;padding:8px 20px;border-radius:999px;border:2px solid rgba(${rgb},.6);background:rgba(${rgb},.14);color:${fg};font-family:Mono;font-weight:800;font-size:26px;letter-spacing:.14em;text-transform:uppercase}
.clock{font-family:Mono;font-weight:800;font-size:200px;letter-spacing:-.04em;line-height:1;margin:14px 0 18px;color:${fg};text-shadow:0 0 24px rgba(${rgb},1),0 0 80px rgba(${rgb},.6),0 0 160px rgba(${rgb},.35)}
.bar{display:flex;gap:6px;width:640px;padding:8px;border:1px solid rgba(255,255,255,.1);border-radius:999px;background:rgba(0,0,0,.4)}
.bar i{flex:1;height:14px;border-radius:4px;background:rgba(255,255,255,.07)}
.bar i.on{background:${solid};box-shadow:0 0 12px rgba(${rgb},.9)}
.tag{margin-top:28px;font-family:Display;font-weight:700;font-size:38px;letter-spacing:-.02em}
.tag b{color:#34d399}
</style></head><body><div class="grid"></div><div class="aura"></div><div class="vig"></div>
<div class="wrap"><div class="brand">${mark}<div>DONTLETITDIE<span>.ONLINE</span></div></div>
<div class="label">${b.label}</div><div class="clock">${b.clock}</div><div class="bar">${bar}</div>
<div class="tag">${b.tag}</div></div></body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const b of buckets) {
  await page.setContent(html(b), { waitUntil: "load" });
  await page.evaluate(async () => {
    await Promise.all([document.fonts.load('800 20px Mono'), document.fonts.load('700 20px Display')]);
    await document.fonts.ready;
  });
  const file = join(out, `${b.key}.png`);
  await page.screenshot({ path: file });
  // Shrink to a 256-colour palette (about a third of the size, no visible banding).
  const py = spawnSync("python3", ["-c", `from PIL import Image
im=Image.open(${JSON.stringify(file)}).convert("RGB")
im.quantize(256,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.FLOYDSTEINBERG).save(${JSON.stringify(file)},optimize=True)`]);
  if (py.status !== 0) console.warn("palette step skipped:", py.stderr?.toString());
  console.log("wrote", file);
}
await browser.close();
