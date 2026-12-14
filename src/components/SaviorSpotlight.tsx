import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Crown, Flag, MousePointerClick, Share2, Shield, Timer } from "lucide-react";
import { useNowSec } from "@/lib/clock-store";
import { formatCount, formatDuration, formatMMSS } from "@/lib/format";
import { earnedBadges } from "@/lib/badges";
import type { Savior } from "@/lib/types";
import SaviorBadges from "./SaviorBadges";
import { PLATFORM_META, PlatformBadge } from "./platform";
import VideoEmbed from "./VideoEmbed";

/** Badges on the live card: "Full Hour Survivor" unlocks the moment the hold reaches 60:00. */
function LiveBadges({ savior, endAt }: { savior: Savior; endAt: number | null }) {
  const nowSec = useNowSec();
  const held = Math.max(0, ((endAt ?? nowSec * 1000) - savior.claimed_at_ms) / 1000);
  return <SaviorBadges earned={earnedBadges(savior, held)} size="xs" className="mt-1.5" />;
}

/**
 * Live race against the #1 longest survivor: how long this savior has held the spotlight and how far
 * they are from the record (the Hall of Fame only counts dethroned saviors, so the current one isn't in it).
 */
function RecordChase({ claimedAt, endAt, record, ended }: { claimedAt: number; endAt: number | null; record: number; ended: boolean }) {
  const nowSec = useNowSec();
  const held = Math.max(0, Math.floor(((endAt ?? nowSec * 1000) - claimedAt) / 1000));
  const broke = record > 0 && held > record;
  const pct = record > 0 ? Math.min(100, (held / record) * 100) : 100;
  const heldTxt = <span className="font-mono font-extrabold tabular-nums text-white">{formatDuration(held)}</span>;
  return (
    <div className="relative mt-3">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] text-slate-400">
        <Timer className="h-4 w-4 shrink-0 text-slate-500" />
        {broke ? (
          <span className="font-mono text-[12px] font-extrabold tracking-wide text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,.6)] sm:text-[13px]">
            👑 NEW ALL-TIME RECORD HOLDER!
          </span>
        ) : (
          <span>
            {ended ? "Held for " : "Holding for "}
            {heldTxt}
            {record > 0 ? (
              <>
                {" "}
                — <span className="font-mono font-extrabold tabular-nums text-emerald-300">{formatDuration(record - held)}</span>{" "}
                {ended ? "short of #1" : "away from breaking #1"}
              </>
            ) : (
              <> — no record yet, this hold sets the first one</>
            )}
          </span>
        )}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]" role="presentation">
        <motion.div
          className={`h-full rounded-full ${
            broke || record === 0
              ? "bg-gradient-to-r from-amber-500 via-amber-300 to-yellow-100 shadow-[0_0_12px_rgba(251,191,36,.8)]"
              : "bg-gradient-to-r from-emerald-600 to-emerald-300 shadow-[0_0_10px_rgba(16,185,129,.6)]"
          }`}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </div>
      {broke && (
        <div className="mt-1 text-[11px] text-slate-500">
          Held {heldTxt}, beating the old record of <span className="font-mono tabular-nums">{formatDuration(record)}</span>
        </div>
      )}
    </div>
  );
}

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
  onReport,
  recordSec,
}: {
  savior: Savior;
  /** #1 longest-survivor hold (seconds): shows the live record chase. Leave out to show the plain hold timer. */
  recordSec?: number;
  /** The season is over and this is its Final Savior. */
  locked?: boolean;
  endAt?: number | null;
  preview?: boolean;
  demo?: boolean;
  onKickOff?: () => void;
  onVisit?: () => void;
  onReport?: () => void;
}) {
  const mega = savior.is_mega;
  const claimed = savior.claimed_at_ms;

  const eyebrow = locked ? `Season ${savior.season} Final Savior` : mega ? "Mega Savior · Gold Crown" : "Current Savior";

  const inner = (
    <article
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
          {!preview && <LiveBadges savior={savior} endAt={locked ? endAt : null} />}
        </div>
      </div>

      {recordSec != null && !preview ? (
        <RecordChase claimedAt={claimed} endAt={locked ? endAt : null} record={recordSec} ended={locked} />
      ) : (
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
      )}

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
            Saved with <span className="font-mono font-extrabold tabular-nums text-white">{formatMMSS(savior.saved_with_sec)}</span> left
          </span>
        )}
      </div>

      <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <a
          href={preview ? undefined : `/go/${savior.id}`}
          target="_blank"
          rel="noopener noreferrer ugc"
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
        <a
          href={preview ? undefined : `/savior/${savior.id}`}
          onClick={(e) => preview && e.preventDefault()}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] text-sm font-semibold text-slate-200 transition hover:bg-white/[0.1]"
        >
          <Share2 className="h-4 w-4" /> Share Profile
        </a>
        <button
          onClick={onKickOff}
          disabled={preview || locked}
          className="arcade arcade-emerald col-span-2 h-11 rounded-xl text-sm normal-case tracking-normal sm:col-span-1"
        >
          Kick Off for $2
        </button>
      </div>

      {savior.video_ref && (
        <div className="relative mt-5">
          <VideoEmbed key={savior.video_ref} videoRef={savior.video_ref} title={`${savior.name || "Creator"}'s featured video`} preview={preview} />
        </div>
      )}
      {onReport && !preview && (
        <div className="relative mt-3 flex justify-end">
          <button
            type="button"
            onClick={onReport}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-slate-500 transition hover:text-red-300"
            aria-label={`Report @${savior.handle}'s listing`}
          >
            <Flag className="h-3 w-3" /> Report
          </button>
        </div>
      )}
      {demo && !preview && (
        <p className="relative mt-3 text-[11px] text-slate-500">Demo mode: creator links point to official platform pages.</p>
      )}
    </article>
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
  onReport?: (s: Savior) => void;
  /** #1 longest-survivor hold, for the record chase. */
  recordSec: number;
}) {
  const { savior } = props;
  return (
    <section id="spotlight" aria-labelledby="spotlight-title" className="mx-auto w-full max-w-3xl scroll-mt-20 px-3 sm:px-6">
      <SectionTitle id="spotlight-title" kicker="The spotlight" title={props.locked ? "This season's Final Savior" : "Who owns the internet right now"} />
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
              onReport={props.onReport && !props.demo ? () => props.onReport!(savior) : undefined}
              recordSec={props.recordSec}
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

export function SectionTitle({ kicker, title, right, id }: { kicker: string; title: string; right?: React.ReactNode; id?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-slate-500">{kicker}</div>
        <h2 id={id} className="mt-1 font-display text-xl font-bold tracking-tightest text-white sm:text-2xl">{title}</h2>
      </div>
      {right}
    </div>
  );
}
