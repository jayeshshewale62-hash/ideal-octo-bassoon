import { AnimatePresence, motion } from "framer-motion";
import { Crown, Hourglass, Lock, Megaphone, RotateCcw, Skull } from "lucide-react";
import { memo, useCallback, useEffect, useState, type ReactNode } from "react";
import { statusFor, useClock, useClockStore } from "@/lib/clock-store";
import { formatClock, formatCount, formatMMSS } from "@/lib/format";
import { CLOCK_DURATION_MS, REACTIONS, type ClockStatus, type Reaction } from "@/lib/types";
import { formatWait, useSabotageCooldown } from "@/lib/sabotage-cooldown";
import { liveShareUrl } from "@/lib/og";
import RewardBadge from "./RewardBadge";
import ShareMenu from "./ShareMenu";
import { previewHandlers, ShareLiveClock, TimePreview, TugOfWar, type PreviewKind } from "./ArenaWidgets";
import { trackShare } from "@/lib/share";

export interface Floater {
  id: number;
  emoji: string;
  x: number;
  drift: number;
  dur: number;
  size: number;
  rise: number;
}
export interface Shock {
  id: number;
  color: string;
}
export interface Delta {
  id: number;
  text: string;
}

const CLOCK_STYLE: Record<ClockStatus, { color: string; shadow: string }> = {
  safe: {
    color: "#d1fae5",
    shadow: "0 0 18px rgba(16,185,129,.85), 0 0 60px rgba(16,185,129,.45), 0 0 120px rgba(16,185,129,.25)",
  },
  warning: {
    color: "#fef3c7",
    shadow: "0 0 18px rgba(245,158,11,.9), 0 0 60px rgba(245,158,11,.45), 0 0 120px rgba(245,158,11,.25)",
  },
  critical: {
    color: "#fee2e2",
    shadow: "0 0 18px rgba(239,68,68,1), 0 0 60px rgba(239,68,68,.6), 0 0 140px rgba(239,68,68,.35)",
  },
  locked: { color: "#94a3b8", shadow: "0 0 24px rgba(148,163,184,.25)" },
};

const SEGMENTS = 30;
const SEG_COLOR: Record<ClockStatus, string> = {
  safe: "bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,.8)]",
  warning: "bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,.8)]",
  critical: "bg-red-500 shadow-[0_0_12px_rgba(239,68,68,.9)]",
  locked: "bg-slate-600",
};

const Clock = memo(function Clock() {
  const tenths = useClock((r) => Math.ceil(r / 100));
  const status = statusFor(tenths * 100);
  const st = CLOCK_STYLE[status];
  return (
    <motion.div
      animate={status === "critical" ? { scale: [1, 1.035, 1] } : { scale: 1 }}
      transition={status === "critical" ? { duration: 1, repeat: Infinity, ease: "easeInOut" } : { duration: 0.3 }}
      className="relative select-none font-mono font-extrabold tabular-nums leading-none tracking-[-0.04em]"
      style={{ color: st.color, textShadow: st.shadow, transition: "color .8s, text-shadow .8s" }}
      aria-live="off"
      role="timer"
    >
      <span className="text-[clamp(3.6rem,19vw,10.5rem)]">{formatClock(tenths * 100)}</span>
    </motion.div>
  );
});

const EnergyBar = memo(function EnergyBar() {
  const filled = useClock((r) => Math.ceil((r / CLOCK_DURATION_MS) * SEGMENTS));
  const status = useClock((r) => statusFor(r));
  return (
    <div className="w-full max-w-xl">
      <div className="flex gap-[3px] rounded-full border border-white/10 bg-black/40 p-1.5">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <div
            key={i}
            className={`h-2.5 flex-1 rounded-[3px] transition-all duration-500 sm:h-3 ${
              i < filled ? SEG_COLOR[status] : "bg-white/[0.06]"
            } ${i === filled - 1 && status === "critical" ? "animate-pulse" : ""}`}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between px-1 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
        <span>00:00 · dead</span>
        <span>energy</span>
        <span>60:00 · full</span>
      </div>
    </div>
  );
});

function ActivityPill({ perMin }: { perMin: number }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-300 backdrop-blur">
      <span className="relative flex h-2 w-2">
        <span className="absolute inset-0 animate-live-dot rounded-full bg-red-500" />
        <span className="relative h-2 w-2 rounded-full bg-red-500" />
      </span>
      <span className="font-mono text-[11px] font-extrabold tracking-wider text-red-300">LIVE</span>
      <span className="text-slate-500">·</span>
      <span className="font-mono font-extrabold tabular-nums text-white">{formatCount(perMin)}</span>
      reactions/min
    </div>
  );
}

const MOBILE_STATUS: Record<ClockStatus, [string, string]> = {
  safe: ["SAFE", "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"],
  warning: ["TICKING LOW", "border-amber-400/40 bg-amber-500/10 text-amber-300"],
  critical: ["CRITICAL", "border-red-400/50 bg-red-500/15 text-red-300 animate-pulse"],
  locked: ["SEASON OVER", "border-amber-300/50 bg-amber-300/10 text-amber-200"],
};

/** Counts down to the next season's opening while a season is over (server-synced time). */
function NextSeasonIn({ at }: { at: number }) {
  const store = useClockStore();
  const [left, setLeft] = useState(() => Math.max(0, at - store.now()));
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, at - store.now())), 1000);
    return () => clearInterval(id);
  }, [at, store]);
  const s = Math.ceil(left / 1000);
  return (
    <span className="font-mono tabular-nums text-white">
      {s > 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "any second"}
    </span>
  );
}

/** Status pill for phones, where the header has no room for it. */
function MobileStatus({ status, paused, awaiting }: { status: ClockStatus; paused: boolean; awaiting: boolean }) {
  const [label, cls] = paused
    ? ["STARTING SOON", "border-sky-400/40 bg-sky-500/10 text-sky-300"]
    : awaiting
      ? ["READY", "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"]
      : MOBILE_STATUS[status];
  return (
    <span className={`whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] min-[400px]:hidden ${cls}`}>
      {label}
    </span>
  );
}

/** What a visitor's "Share the clock" post says, by what the clock is doing right now. */
function shareText(o: { status: ClockStatus; paused: boolean; awaiting: boolean; season: number }): string {
  if (o.paused) return "The internet's 60-minute clock starts soon. One clock, the whole internet, don't let it die 💣";
  if (o.status === "locked") return `☠️ Season ${o.season} of the internet's 60-minute clock just died. Season ${o.season + 1} opens soon: who saves it first?`;
  if (o.awaiting) return `Season ${o.season} of the internet's 60-minute clock is open. Whoever saves it first takes the spotlight 💣`;
  if (o.status === "critical") return "🚨 The internet's 60-minute clock has under a minute left! Somebody save it before it dies 💣";
  return "The internet's 60-minute clock is ticking. $2 resets it to 60:00 and puts you in the spotlight. Don't let it die 💣";
}

/** "Share Live Clock" post: the live time while the clock runs, otherwise the state-specific line. */
function liveShareText(o: { status: ClockStatus; paused: boolean; awaiting: boolean; season: number }, remainingMs: number): string {
  if (o.paused || o.awaiting || o.status === "locked") return shareText(o);
  return `This website dies in ${formatMMSS(Math.ceil(remainingMs / 1000))} unless someone saves it for $2 — or shaves 5 minutes off for $1 💣`;
}

function ReactionDock({
  onReact,
  counts,
}: {
  onReact: (e: Reaction) => void;
  counts: Record<string, number>;
}) {
  return (
    <div className="glass inline-flex items-center gap-1 rounded-full p-1.5">
      {REACTIONS.map((e) => (
        <motion.button
          key={e}
          whileTap={{ scale: 0.72, rotate: -8 }}
          whileHover={{ y: -3, scale: 1.08 }}
          transition={{ type: "spring", stiffness: 600, damping: 14 }}
          onClick={() => onReact(e)}
          className="group flex h-11 min-w-[3.4rem] flex-col items-center justify-center rounded-full px-2 transition hover:bg-white/[0.07] sm:h-12 sm:min-w-[4rem]"
          aria-label={`React ${e}`}
        >
          <span className="text-[22px] leading-none sm:text-2xl">{e}</span>
          <span className="mt-0.5 font-mono text-[9px] font-extrabold tabular-nums text-slate-500 group-hover:text-slate-300">
            {Intl.NumberFormat("en", { notation: "compact" }).format(counts[e] ?? 0)}
          </span>
        </motion.button>
      ))}
    </div>
  );
}

/**
 * "Shave 5:00 off" with the per-user cooldown: while it runs the button is disabled and shows the
 * wait. Its own component, so the once-a-second tick doesn't re-render the whole stage.
 */
function SabotageButton({
  onSabotage,
  disabled,
  onPreview,
}: {
  onSabotage: () => void;
  disabled: boolean;
  onPreview: (k: PreviewKind | null) => void;
}) {
  const wait = useSabotageCooldown();
  const cooling = wait > 0;
  // Drop the preview the moment the button stops being usable.
  useEffect(() => {
    if (disabled || cooling) onPreview(null);
  }, [disabled, cooling, onPreview]);
  return (
    <div className="order-2 flex flex-col sm:order-1">
      <button
        onClick={onSabotage}
        disabled={disabled || cooling}
        {...previewHandlers("sabotage", onPreview, !disabled && !cooling)}
        aria-describedby={cooling ? "sabotage-cooldown" : undefined}
        className="arcade arcade-crimson h-14 w-full flex-col gap-0 text-[15px] sm:h-[72px] sm:text-base"
      >
        {cooling ? (
          <>
            <span className="flex items-center gap-1.5 text-[13px] sm:text-sm">
              <Hourglass className="h-4 w-4" strokeWidth={2.6} /> On cooldown
            </span>
            <span className="font-mono text-xs tabular-nums opacity-90">{formatWait(wait)}</span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5">
              <Skull className="h-4 w-4" strokeWidth={2.6} /> Shave 5:00 off
            </span>
            <span className="font-mono text-xs opacity-90">$1</span>
          </>
        )}
      </button>
      {cooling && (
        <p id="sabotage-cooldown" role="status" className="mt-1.5 text-center font-mono text-[11px] tabular-nums text-red-200/90">
          Sabotage cooldown: {formatWait(wait)}
        </p>
      )}
    </div>
  );
}

export default function CountdownStage({
  status,
  paused = false,
  pausedExtra,
  activityPerMin,
  reactions,
  floaters,
  shocks,
  deltas,
  finalHandle,
  season = 1,
  awaiting = false,
  nextSeasonAt = null,
  onRemoveFloater,
  onRemoveShock,
  onRemoveDelta,
  onSave,
  onMega,
  onSabotage,
  onReact,
  appUrl,
  totalSaves = 0,
  totalSabotages = 0,
}: {
  status: ClockStatus;
  paused?: boolean;
  /** Shown between the energy bar and the buttons while the clock is paused (the notify-me form). */
  pausedExtra?: ReactNode;
  activityPerMin: number;
  reactions: Record<string, number>;
  floaters: Floater[];
  shocks: Shock[];
  deltas: Delta[];
  finalHandle: string | null;
  season?: number;
  /** Season open, frozen at 60:00 until its first save. */
  awaiting?: boolean;
  /** While a season is over: when the next one opens (server ms). */
  nextSeasonAt?: number | null;
  onRemoveFloater: (id: number) => void;
  onRemoveShock: (id: number) => void;
  onRemoveDelta: (id: number) => void;
  onSave: () => void;
  onMega: () => void;
  onSabotage: () => void;
  onReact: (e: Reaction) => void;
  /** Site URL for share links. */
  appUrl: string;
  /** For the Saviors vs. Saboteurs bar. */
  totalSaves?: number;
  totalSabotages?: number;
}) {
  const locked = status === "locked";
  const disabled = locked || paused;
  const rally = status === "critical" && !paused && !awaiting;
  const text = shareText({ status, paused, awaiting, season });
  const store = useClockStore();
  const [preview, setPreview] = useState<PreviewKind | null>(null);
  useEffect(() => {
    if (disabled) setPreview(null);
  }, [disabled]);
  const getLiveText = useCallback(
    () => liveShareText({ status, paused, awaiting, season }, store.remaining()),
    [status, paused, awaiting, season, store],
  );
  const onShared = useCallback((method: "native" | "copy") => trackShare(method, "clock"), []);
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate z-20 mx-auto flex w-full max-w-4xl flex-col items-center px-3 pb-4 pt-3 sm:px-6 sm:pt-8"
    >
      {/* Floating crowd reactions */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <AnimatePresence>
          {floaters.map((f) => (
            <motion.span
              key={f.id}
              className="absolute bottom-[12%] select-none"
              style={{ left: `${f.x * 100}%`, fontSize: f.size }}
              initial={{ y: 0, x: 0, opacity: 0, scale: 0.4 }}
              animate={{
                y: -f.rise,
                x: [0, f.drift, -f.drift * 0.6, f.drift * 0.35],
                opacity: [0, 1, 1, 0],
                scale: [0.4, 1.25, 1, 0.85],
                rotate: [0, f.drift / 6, -f.drift / 8, 0],
              }}
              transition={{ duration: f.dur, ease: "easeOut" }}
              onAnimationComplete={() => onRemoveFloater(f.id)}
            >
              {f.emoji}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      <h1
        id="hero-title"
        className="mb-2.5 text-balance text-center font-display text-[11px] font-bold uppercase tracking-[0.14em] text-slate-300 min-[400px]:text-xs sm:mb-4 sm:text-base sm:tracking-[0.18em]"
      >
        {/* Two fixed lines on phones (one sentence each): whether it wrapped used to depend on which
            font had loaded, which moved the whole page. */}
        <span className="block sm:inline">The internet&apos;s 60-minute clock.</span>{" "}
        <span className="block text-white sm:inline">Don&apos;t let it die.</span>
      </h1>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <ActivityPill perMin={activityPerMin} />
        <span className="whitespace-nowrap rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.14em] text-slate-200">
          SEASON {season}
        </span>
        <MobileStatus status={status} paused={paused} awaiting={awaiting && !paused} />
      </div>

      <div className="relative mt-2 flex w-full flex-col items-center sm:mt-5">
        {/* Shockwave rings */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 -translate-x-1/2 -translate-y-1/2">
          <AnimatePresence>
            {shocks.map((s) => (
              <motion.div key={s.id} className="absolute left-0 top-0" exit={{ opacity: 0 }}>
                {[0, 0.12, 0.24].map((delay, i) => (
                  <motion.div
                    key={i}
                    className="absolute h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-64 sm:w-64"
                    style={{ border: `${3 - i}px solid ${s.color}`, boxShadow: `0 0 40px ${s.color}, inset 0 0 40px ${s.color}` }}
                    initial={{ scale: 0.2, opacity: 0.95 }}
                    animate={{ scale: 4.2, opacity: 0 }}
                    transition={{ duration: 1.3, delay, ease: [0.16, 1, 0.3, 1] }}
                    onAnimationComplete={i === 2 ? () => onRemoveShock(s.id) : undefined}
                  />
                ))}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <Clock />

        {/* Hover/focus preview of what a buy button does to the clock */}
        <div className="pointer-events-none absolute left-1/2 top-0 z-30 -translate-x-1/2 -translate-y-[85%] sm:left-auto sm:right-[6%] sm:translate-x-0 sm:-translate-y-1/2">
          <TimePreview kind={preview} />
        </div>

        {/* Sabotage delta badges */}
        <div className="pointer-events-none absolute right-[4%] top-0 sm:right-[10%]">
          <AnimatePresence>
            {deltas.map((d) => (
              <motion.div
                key={d.id}
                className="absolute right-0 whitespace-nowrap rounded-xl border border-red-400/60 bg-red-500/20 px-3 py-1 font-mono text-xl font-extrabold text-red-300 shadow-[0_0_30px_rgba(239,68,68,.6)] backdrop-blur sm:text-3xl"
                initial={{ y: 20, opacity: 0, scale: 0.6 }}
                animate={{ y: -70, opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 1, 1] }}
                transition={{ duration: 2.2, ease: "easeOut" }}
                onAnimationComplete={() => onRemoveDelta(d.id)}
              >
                {d.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {paused && (
          <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-sky-500/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-sky-200">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" /> Clock starts soon
          </div>
        )}

        {locked && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-2 flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-2xl border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-center font-mono text-[11px] uppercase tracking-[0.16em] text-amber-200"
          >
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <Lock className="h-3.5 w-3.5" /> Season {season} is over
            </span>
            {finalHandle && <span className="text-amber-100">@{finalHandle} is the Final Savior</span>}
          </motion.div>
        )}
        {locked && nextSeasonAt && (
          <p className="mt-2 text-center text-sm text-slate-300">
            Season {season + 1} opens in <NextSeasonIn at={nextSeasonAt} />
          </p>
        )}

        {awaiting && !paused && !locked && (
          <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 text-center font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-200">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Season {season} starts with the first save
          </div>
        )}
      </div>

      <div className="mt-3 w-full sm:mt-7">
        <div className="flex justify-center">
          <EnergyBar />
        </div>
      </div>

      {paused && pausedExtra}

      {/* Near death: the cheapest way to help is to get someone else to save it. */}
      <AnimatePresence>
        {rally && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="mt-4 flex justify-center sm:mt-5"
          >
            <ShareMenu
              text={text}
              url={liveShareUrl(appUrl)}
              title="The clock is dying"
              contentType="rally"
              className="inline-flex h-11 animate-pulse items-center gap-2 rounded-full border border-red-400/70 bg-red-500/20 px-4 text-sm font-bold text-red-100 shadow-[0_0_28px_rgba(239,68,68,.45)] transition hover:bg-red-500/30"
            >
              <Megaphone className="h-4 w-4" strokeWidth={2.6} /> Under a minute! Rally your followers
            </ShareMenu>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tactile arcade actions */}
      <div className="mt-4 grid w-full max-w-2xl grid-cols-2 gap-x-3 gap-y-3 sm:mt-8 sm:grid-cols-[1fr_1.35fr_1fr] sm:gap-4">
        <button
          onClick={onSave}
          disabled={disabled}
          {...previewHandlers("save", setPreview, !disabled)}
          className="arcade arcade-emerald order-1 col-span-2 h-16 text-[19px] sm:order-2 sm:col-span-1 sm:h-[72px] sm:text-xl"
        >
          <RotateCcw className="h-5 w-5" strokeWidth={3} />
          Reset to 60:00
          <span className="rounded-lg bg-black/20 px-1.5 py-0.5 font-mono text-base">$2</span>
        </button>
        <SabotageButton onSabotage={onSabotage} disabled={disabled || awaiting} onPreview={setPreview} />
        <button
          onClick={onMega}
          disabled={disabled}
          {...previewHandlers("save", setPreview, !disabled)}
          className="arcade arcade-gold order-3 h-14 flex-col gap-0 text-[15px] sm:h-[72px] sm:text-base"
        >
          <span className="flex items-center gap-1.5">
            <Crown className="h-4 w-4" strokeWidth={2.6} /> Mega Savior
          </span>
          <span className="font-mono text-xs opacity-90">$10</span>
        </button>
      </div>

      {!locked && <RewardBadge onSave={onSave} onMega={onMega} disabled={disabled} />}

      <div className="mt-3 flex w-full flex-col items-center gap-2 sm:mt-6 sm:gap-3">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <ReactionDock onReact={onReact} counts={reactions} />
          <ShareLiveClock getText={getLiveText} url={liveShareUrl(appUrl)} onShared={onShared} />
        </div>
        <TugOfWar saves={totalSaves} sabotages={totalSabotages} />
      </div>
    </section>
  );
}
