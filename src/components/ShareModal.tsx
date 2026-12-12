import { ArrowUpRight, Check, Copy, Download, Loader2, RotateCcw, Share2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatMMSS } from "@/lib/format";
import { liveShareUrl } from "@/lib/og";
import { markOwnSavior, withVia } from "@/lib/referral";
import { trackShare } from "@/lib/share";
import Modal from "./Modal";
import ShareMenu from "./ShareMenu";

export interface ShareData {
  kind: "save" | "mega" | "sabotage";
  handle: string;
  remainingSec: number | null;
  pending: boolean;
  saviorId?: string | null;
  /** Set when the payment arrived too late (clock dead/paused) or couldn't be applied, and was refunded. */
  refund?: { state: "refunded" | "issue"; reason: "clock_locked" | "invalid_details" } | null;
}

const PRICE_LABEL: Record<ShareData["kind"], string> = { save: "$2", mega: "$10", sabotage: "$1" };

const W = 600;
const H = 340;

const FONTS = {
  mono: "'JetBrains Mono', ui-monospace, monospace",
  display: "'Space Grotesk', system-ui, sans-serif",
  sans: "'Inter Variable', system-ui, sans-serif",
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

let logoPromise: Promise<HTMLImageElement | null> | null = null;
function loadLogo(): Promise<HTMLImageElement | null> {
  logoPromise ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/logo.png"; // PNG, not SVG: some browsers block exporting a canvas that drew an SVG
  });
  return logoPromise;
}

function draw(canvas: HTMLCanvasElement, d: ShareData, site: string, logo: HTMLImageElement | null) {
  const dpr = 2;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const { mono, display, sans } = FONTS;
  const accent = d.kind === "mega" ? "#FBBF24" : d.kind === "sabotage" ? "#EF4444" : "#10B981";

  // Canvas
  ctx.fillStyle = "#05070D";
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.52, 10, W * 0.5, H * 0.52, W * 0.6);
  glow.addColorStop(0, `${accent}55`);
  glow.addColorStop(0.5, `${accent}14`);
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Dot grid
  ctx.fillStyle = "rgba(148,163,184,0.13)";
  for (let x = 11; x < W; x += 22) for (let y = 11; y < H; y += 22) ctx.fillRect(x, y, 1.2, 1.2);

  // Frame
  roundRect(ctx, 10, 10, W - 20, H - 20, 22);
  ctx.strokeStyle = d.kind === "mega" ? "rgba(251,191,36,0.7)" : "rgba(255,255,255,0.12)";
  ctx.lineWidth = d.kind === "mega" ? 2 : 1;
  ctx.stroke();

  // Header
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.font = `800 17px ${mono}`;
  let brandX = 32;
  if (logo) {
    ctx.drawImage(logo, 26, 23, 42, 42);
    brandX = 74;
  }
  const brand = logo ? "DONTLETITDIE" : "💣 DONTLETITDIE";
  ctx.fillText(brand, brandX, 44);
  const brandW = ctx.measureText(brand).width;
  ctx.fillStyle = accent;
  ctx.fillText(".ONLINE", brandX + brandW, 44);

  const pill = d.kind === "mega" ? "👑 MEGA SAVIOR" : d.kind === "sabotage" ? "💀 SABOTEUR" : "🛡️ SAVIOR";
  ctx.font = `800 12px ${mono}`;
  const pw = ctx.measureText(pill).width + 24;
  roundRect(ctx, W - 32 - pw, 30, pw, 28, 14);
  ctx.fillStyle = `${accent}26`;
  ctx.fill();
  ctx.strokeStyle = `${accent}99`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillText(pill, W - 32 - pw + 12, 45);

  // Headline
  const t = d.remainingSec != null ? formatMMSS(d.remainingSec) : null;
  const headline =
    d.kind === "sabotage" ? "SHAVED 5:00 OFF!" : t ? `SAVED AT ${t}!` : "SAVED THE CLOCK!";
  ctx.textAlign = "center";
  ctx.font = `800 58px ${mono}`;
  let size = 58;
  while (ctx.measureText(headline).width > W - 70 && size > 30) {
    size -= 2;
    ctx.font = `800 ${size}px ${mono}`;
  }
  ctx.shadowColor = accent;
  ctx.shadowBlur = 28;
  ctx.fillStyle = d.kind === "mega" ? "#FDE68A" : "#ffffff";
  ctx.fillText(headline, W / 2, 158);
  ctx.shadowBlur = 0;

  // Sub
  const handle = `@${d.handle}`;
  const sub = d.kind === "sabotage" ? `${handle} sabotaged dontletitdie.online` : `${handle} owns dontletitdie.online`;
  size = 26;
  ctx.font = `700 ${size}px ${display}`;
  while (ctx.measureText(sub).width > W - 80 && size > 14) {
    size -= 1;
    ctx.font = `700 ${size}px ${display}`;
  }
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText(sub, W / 2, 214);

  // Energy bar
  const segs = 24;
  const bw = 360;
  const bx = (W - bw) / 2;
  const filled = d.kind === "sabotage" ? 6 : segs;
  for (let i = 0; i < segs; i++) {
    const sw = bw / segs - 3;
    roundRect(ctx, bx + i * (bw / segs), 248, sw, 8, 2);
    ctx.fillStyle = i < filled ? accent : "rgba(255,255,255,0.08)";
    ctx.fill();
  }

  // Footer
  ctx.textAlign = "left";
  ctx.font = `500 13px ${sans}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("60 minutes. One clock. The whole internet.", 32, H - 42);
  ctx.textAlign = "right";
  ctx.font = `800 13px ${mono}`;
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(site.replace(/^https?:\/\//, ""), W - 32, H - 42);
  ctx.textAlign = "left";
}

export default function ShareModal({
  open,
  onClose,
  data,
  appUrl,
}: {
  open: boolean;
  onClose: () => void;
  data: ShareData | null;
  appUrl: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);
  const site = appUrl;

  const render = useCallback(async () => {
    if (!canvasRef.current || !data) return;
    let logo: HTMLImageElement | null = null;
    try {
      [, logo] = await Promise.all([document.fonts?.ready, loadLogo()]);
    } catch {}
    if (canvasRef.current) draw(canvasRef.current, data, site, logo);
  }, [data, site]);

  useEffect(() => markOwnSavior(data?.saviorId), [data?.saviorId]);

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => void render());
    return () => cancelAnimationFrame(id);
  }, [open, render]);

  if (!data) return null;
  if (data.refund) {
    const late = data.refund.reason === "clock_locked";
    const ok = data.refund.state === "refunded";
    return (
      <Modal open={open} onClose={onClose} title={late ? "Too late! The clock beat you." : "We couldn't apply that one."} eyebrow="Payment refunded" accent="crimson">
        <div role="status" className="flex gap-3 rounded-2xl border border-white/10 bg-black/30 p-4 text-[14px] leading-relaxed text-slate-200">
          <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
          <p>
            {late
              ? "Your payment landed after the clock had already run out, so it couldn't count."
              : "Something in your checkout details couldn't be applied to the clock."}{" "}
            {ok ? (
              <>
                <b className="text-white">We've refunded your {PRICE_LABEL[data.kind]} automatically.</b> Depending on your bank, it can take a
                few business days to show up.
              </>
            ) : (
              <>
                We couldn't refund it automatically, so we'll do it by hand. Email{" "}
                <a className="font-semibold text-emerald-300 underline" href="mailto:support@dontletitdie.online">
                  support@dontletitdie.online
                </a>{" "}
                with your receipt if it hasn't arrived in a few days.
              </>
            )}
          </p>
        </div>
        <button onClick={onClose} className="arcade arcade-emerald mt-4 h-12 w-full text-sm normal-case tracking-normal">
          Got it
        </button>
      </Modal>
    );
  }
  const t = data.remainingSec != null ? formatMMSS(data.remainingSec) : null;
  // A savior's links carry ?via=<their id>: anyone who comes in through them and saves the clock
  // earns them the Recruiter badge.
  const shareUrl = data.kind !== "sabotage" && data.saviorId ? withVia(`${site}/savior/${data.saviorId}`, data.saviorId) : liveShareUrl(site);
  const shareText =
    data.kind === "sabotage"
      ? "I just shaved 5:00 off the internet's doomsday clock 💀 tick tock. Somebody save it →"
      : `${t ? `SAVED AT ${t}! ` : ""}⚡ @${data.handle} owns ${site.replace(/^https?:\/\//, "")} right now${
          data.kind === "mega" ? " with the 👑 gold crown" : ""
        }. 60 minutes. One clock. Don't let it die 💣`;
  const caption = `${shareText} ${shareUrl} #dontletitdie`;

  async function download() {
    const c = canvasRef.current;
    if (!c) return;
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dontletitdie-${data!.handle}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(caption);
      trackShare("copy", "flex");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={data.kind === "sabotage" ? "Chaos delivered." : "You saved the internet."}
      eyebrow="Flex card"
      accent={data.kind === "mega" ? "gold" : data.kind === "sabotage" ? "crimson" : "emerald"}
    >
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black">
        <canvas ref={canvasRef} className="block aspect-[600/340] w-full" style={{ width: "100%", height: "auto" }} />
        {data.pending && (
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/70 py-1.5 text-[11px] text-slate-300">
            <Loader2 className="h-3 w-3 animate-spin" /> Confirming your payment with the vault…
          </div>
        )}
      </div>
      <p className="mt-3 rounded-xl border border-white/10 bg-black/30 p-3 text-[13px] leading-relaxed text-slate-300">
        {caption}
      </p>
      <ShareMenu
        text={`${shareText} #dontletitdie`}
        url={shareUrl}
        title={data.kind === "sabotage" ? "Chaos delivered" : "I saved the internet's clock"}
        contentType="flex"
        full
        className="arcade arcade-emerald mt-4 h-12 w-full text-sm normal-case tracking-normal"
      >
        <Share2 className="h-4 w-4" /> Share it
      </ShareMenu>
      {data.kind !== "sabotage" && data.saviorId && (
        <p className="mt-2 text-center text-[12px] text-slate-400">
          📣 Your link is yours: if someone it brings in saves the clock, you earn the <b className="text-fuchsia-200">Recruiter</b> badge.
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button
          onClick={download}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] text-sm font-semibold text-white transition hover:bg-white/[0.12]"
        >
          <Download className="h-4 w-4" /> Download PNG
        </button>
        <button
          onClick={copy}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] text-sm font-semibold text-white transition hover:bg-white/[0.12]"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied!" : "Copy Post Caption"}
        </button>
      </div>
      {data.saviorId && (
        <a
          href={`/savior/${data.saviorId}`}
          className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-emerald-300 hover:text-emerald-200"
        >
          Open your savior profile page <ArrowUpRight className="h-4 w-4" />
        </a>
      )}
    </Modal>
  );
}
