"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Crown, Eye, EyeOff, MousePointerClick, Shield, Timer } from "lucide-react";
import { useState } from "react";
import { useNowSec } from "@/lib/clock-store";
import { formatCount, formatDuration, formatMMSS } from "@/lib/format";
import type { Savior } from "@/lib/types";
import { PLATFORM_META, PlatformBadge } from "./platform";

function HoldTimer({ claimedAt, endAt }: { claimedAt: number; endAt: number | null }) {
  const nowSec = useNowSec();
  const end = endAt ?? nowSec * 1000;
  return <span className="font-mono font-extrabold tabular-nums text-white">{formatDuration((end - claimedAt) / 1000)}</span>;
}

export function Avatar({ savior, size = 56 }: { savior: Pick<Savior, "name" | "platform" | "is_mega">; size?: number }) {
  const m = PLATFORM_META[savior.platform];
  const initial = (savior.name || "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <div
      className="relative grid shrink-0 place-items-center rounded-2xl font-display font-bold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(135deg, ${m.color}55, #0f172a 70%)`,
        boxShadow: `0 0 0 1px ${m.color}66, 0 10px 30px -8px ${m.glow}`,
      }}
    >
      {initial}
      {savior.is_mega && (
        <Crown
          className="absolute -right-2 -top-3 h-6 w-6 rotate-12 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,.9)]"
          fill="currentColor"
        />
      )}
    </div>
  );
}

export function SaviorCard({
  savior,
  locked = false,
  endAt = null,
  preview = false,
  demo = false,
  onKickOff,
  onVisit,
}: {
  savior: Savior;
  locked?: boolean;
  endAt?: number | null;
  preview?: boolean;
  demo?: boolean;
  onKickOff?: () => void;
  onVisit?: () => void;
}) {
  const [showVideo, setShowVideo] = useState(true);
  const mega = savior.is_mega;
  const claimed = new Date(savior.claimed_at).getTime();

  const eyebrow = locked ? "Immortalized Final Savior" : mega ? "Mega Savior · Gold Crown" : "Current Savior";

  const inner = (
    <div
      className={`relative overflow-hidden rounded-[22px] ${
        mega || locked ? "bg-[#0b0d14]/95" : "glass"
      } p-4 sm:p-6`}
    >
      {(mega || locked) && (
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[80%] -translate-x-1/2 rounded-full bg-amber-400/20 blur-3xl" />
      )}
      <div className="relative flex items-center justify-between gap-3">
        <span
          className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] sm:text-[11px] ${
            mega || locked ? "gold-text" : "text-emerald-300"
          }`}
        >
          {mega || locked ? <Crown className="h-3.5 w-3.5 text-amber-300" /> : <Shield className="h-3.5 w-3.5" />}
          {eyebrow}
        </span>
        <PlatformBadge platform={savior.platform} size="md" />
      </div>

      <div className="relative mt-4 flex items-center gap-3.5">
        <Avatar savior={savior} size={preview ? 48 : 60} />
        <div className="min-w-0">
          <div className="truncate font-display text-xl font-bold tracking-tightest text-white sm:text-2xl">
            {savior.name || "Your Name"}
          </div>
          <div className="truncate font-mono text-sm font-extrabold text-slate-400">@{savior.handle || "handle"}</div>
        </div>
      </div>

      <div className="relative mt-3 flex items-center gap-2 text-[13px] text-slate-400">
        <Timer className="h-4 w-4 text-slate-500" />
        {preview ? (
          <span>
            Holding the screen for <span className="font-mono font-extrabold text-white">0s</span>
          </span>
        ) : (
          <span>
            {locked ? "Held the screen for " : "Holding the screen for "}
            <HoldTimer claimedAt={claimed} endAt={locked ? endAt : null} />
          </span>
        )}
      </div>

      <blockquote
        className={`relative mt-4 border-l-2 pl-3.5 font-display text-lg font-bold leading-snug tracking-tight text-white sm:text-[22px] ${
          mega || locked ? "border-amber-300/70" : "border-emerald-400/70"
        }`}
      >
        “{savior.message || "Your one-line message to the entire internet."}”
      </blockquote>

      <div className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <MousePointerClick className="h-3.5 w-3.5" />
          <motion.span
            key={savior.clicks}
            initial={{ y: -6, opacity: 0.2 }}
            animate={{ y: 0, opacity: 1 }}
            className="font-mono font-extrabold tabular-nums text-white"
          >
            {formatCount(savior.clicks)}
          </motion.span>
          clicks sent
        </span>
        {!preview && (
          <span>
            Saved with <span className="font-mono font-extrabold text-white">{formatMMSS(savior.saved_with_sec)}</span> left
          </span>
        )}
      </div>

      <div className="relative mt-5 grid grid-cols-2 gap-2.5">
        <a
          href={preview ? undefined : `/go/${savior.id}`}
          target="_blank"
          rel="noopener noreferrer nofollow"
          onClick={(e) => {
            if (preview) e.preventDefault();
            else onVisit?.();
          }}
          className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition ${
            mega || locked
              ? "border-amber-300/40 bg-amber-300/10 text-amber-100 hover:bg-amber-300/20"
              : "border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]"
          }`}
        >
          Visit Creator <ArrowUpRight className="h-4 w-4" />
        </a>
        <button
          onClick={onKickOff}
          disabled={preview || locked}
          className="arcade arcade-emerald h-11 rounded-xl text-sm normal-case tracking-normal"
        >
          Kick Off for $2
        </button>
      </div>

      {savior.youtube_video_id && (
        <div className="relative mt-5">
          <button
            onClick={() => setShowVideo((v) => !v)}
            className="mb-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-white"
          >
            {showVideo ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showVideo ? "Hide Video" : "Show Video"}
          </button>
          <AnimatePresence initial={false}>
            {showVideo && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="relative rounded-2xl border border-white/10 bg-black p-1.5 shadow-[0_0_60px_-10px_rgba(255,0,51,.45)]">
                  <div className="relative aspect-video overflow-hidden rounded-xl">
                    {preview ? (
                      <div className="grid h-full w-full place-items-center bg-gradient-to-br from-red-900/40 to-black font-mono text-xs text-slate-400">
                        ▶ youtube-nocookie embed · {savior.youtube_video_id}
                      </div>
                    ) : (
                      <iframe
                        className="absolute inset-0 h-full w-full"
                        src={`https://www.youtube-nocookie.com/embed/${savior.youtube_video_id}?rel=0&modestbranding=1&playsinline=1`}
                        title={`${savior.name}'s video`}
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                      />
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      {demo && !preview && (
        <p className="relative mt-3 text-[11px] text-slate-500">Demo mode: links point to official platform pages.</p>
      )}
    </div>
  );

  if (mega || locked) {
    return <div className="gold-frame rounded-3xl shadow-[0_0_80px_-20px_rgba(251,191,36,.5)]">{inner}</div>;
  }
  return inner;
}

export default function SaviorSpotlight(props: {
  savior: Savior | null;
  locked: boolean;
  endAt: number;
  demo: boolean;
  onKickOff: () => void;
  onVisit: () => void;
}) {
  const { savior } = props;
  return (
    <section className="mx-auto w-full max-w-3xl px-3 sm:px-6">
      <SectionTitle kicker="The spotlight" title={props.locked ? "Final Savior" : "Who owns the internet right now"} />
      <AnimatePresence mode="popLayout">
        {savior ? (
          <motion.div
            key={savior.id}
            initial={{ opacity: 0, x: 60, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -60, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
          >
            <SaviorCard
              savior={savior}
              locked={props.locked}
              endAt={props.endAt}
              demo={props.demo}
              onKickOff={props.onKickOff}
              onVisit={props.onVisit}
            />
          </motion.div>
        ) : (
          <motion.div key="empty" className="glass rounded-3xl p-8 text-center">
            <div className="text-4xl">🫥</div>
            <p className="mt-3 font-display text-xl font-bold text-white">The spotlight is empty.</p>
            <p className="mt-1 text-sm text-slate-400">Be the first savior. Your name, your link, the whole homepage.</p>
            <button onClick={props.onKickOff} className="arcade arcade-emerald mt-5 h-12 px-6 text-sm">
              Claim it for $2
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function SectionTitle({ kicker, title, right }: { kicker: string; title: string; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-slate-500">{kicker}</div>
        <h2 className="mt-1 font-display text-xl font-bold tracking-tightest text-white sm:text-2xl">{title}</h2>
      </div>
      {right}
    </div>
  );
}
