import { AnimatePresence, motion } from "framer-motion";
import { Bell, Check, Copy, Loader2, PartyPopper } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { liveShareUrl } from "@/lib/og";
import { PushLaunchButton } from "./PushToggle";

const STORAGE_KEY = "dlid:waitlist";
const SEGMENTS = 20;

type Joined = { position: number | null; already: boolean };

/** Emerald at the start of the bar, amber at the end. */
function segColor(i: number): string {
  const t = i / (SEGMENTS - 1);
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(16, 245)},${mix(185, 158)},${mix(129, 11)})`;
}

function ProgressCard({ count, goal }: { count: number; goal: number }) {
  const pct = Math.min(1, count / goal);
  const filled = count > 0 ? Math.max(1, Math.round(pct * SEGMENTS)) : 0;
  const left = Math.max(0, goal - count);
  return (
    <div className="rounded-2xl border border-white/10 bg-black/40 p-3.5 backdrop-blur sm:p-4">
      <p className="mb-2.5 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400 sm:text-[11px]">
        Clock starts at {goal.toLocaleString("en")} sign-ups
      </p>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p className="font-mono text-[15px] font-extrabold tabular-nums text-white sm:text-base">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={count}
              initial={{ y: -10, opacity: 0, color: "#6ee7b7" }}
              animate={{ y: 0, opacity: 1, color: "#ffffff" }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="inline-block"
            >
              {count.toLocaleString("en")}
            </motion.span>
          </AnimatePresence>
          <span className="text-slate-500"> / {goal.toLocaleString("en")}</span>{" "}
          <span className="font-sans text-[13px] font-semibold text-slate-300">joined</span>
        </p>
        <p className="text-[12px] font-medium text-slate-400 sm:text-[13px]">
          {left > 0 ? (
            <>
              <span className="font-mono font-extrabold tabular-nums text-amber-300">{left.toLocaleString("en")}</span>{" "}
              {left === 1 ? "spot" : "spots"} left to unlock the clock
            </>
          ) : (
            <span className="font-semibold text-emerald-300">Goal reached! The clock starts soon.</span>
          )}
        </p>
      </div>
      <div
        className="mt-2.5 flex gap-[3px] rounded-full border border-white/10 bg-black/50 p-1"
        role="progressbar"
        aria-label="Launch list progress"
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(count, goal)}
      >
        {Array.from({ length: SEGMENTS }, (_, i) => {
          const on = i < filled;
          const c = segColor(i);
          return (
            <span
              key={i}
              className={`h-2.5 flex-1 rounded-[3px] transition-all duration-700 ease-out ${on && i === filled - 1 && left > 0 ? "animate-pulse" : ""}`}
              style={{
                background: on ? c : "rgba(255,255,255,.06)",
                boxShadow: on ? `0 0 10px ${c}` : "none",
                transitionDelay: `${i * 35}ms`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

/**
 * Pre-launch launch-list card: live progress toward the goal, the email sign-up, and a
 * "You're #N" confirmation with a copy-link button. Only rendered while the clock is paused.
 */
export default function NotifyForm({
  appUrl,
  count: serverCount,
  goal,
}: {
  appUrl: string;
  count: number | null;
  goal: number;
}) {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [joined, setJoined] = useState<Joined | null>(null);
  const [localCount, setLocalCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const started = useRef(Date.now());
  const honeypot = useRef<HTMLInputElement>(null);
  // Polls can briefly return a cached count older than our own sign-up: never show less.
  const count = Math.max(serverCount ?? 0, localCount);

  useEffect(() => {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (!v) return;
      const parsed = v === "1" ? {} : (JSON.parse(v) as { n?: number });
      setJoined({ position: typeof parsed.n === "number" ? parsed.n : null, already: true });
    } catch {}
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    setError("");
    setSending(true);
    try {
      const ref = new URLSearchParams(location.search).get("ref") ?? "";
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ref, t: started.current, website: honeypot.current?.value ?? "" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        waitlistCount?: number;
        position?: number | null;
        alreadySubscribed?: boolean;
      };
      if (!res.ok) throw new Error(data.error || `Something went wrong (HTTP ${res.status}).`);
      if (typeof data.waitlistCount === "number") setLocalCount(data.waitlistCount);
      const position = typeof data.position === "number" && data.position > 0 ? data.position : null;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(position ? { n: position } : {}));
      } catch {}
      setJoined({ position, already: !!data.alreadySubscribed });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSending(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(liveShareUrl(appUrl));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  return (
    <div className="mx-auto mt-5 w-full max-w-md space-y-3 sm:mt-6">
      <ProgressCard count={count} goal={goal} />

      {joined ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 24 }}
          className="rounded-2xl border border-emerald-400/40 bg-emerald-500/[0.08] px-4 py-4 text-center shadow-[0_0_40px_rgba(16,185,129,.15)]"
          role="status"
        >
          <p className="flex items-center justify-center gap-2 font-display text-lg font-bold text-white">
            <PartyPopper className="h-5 w-5 text-amber-300" />
            {joined.position
              ? joined.already
                ? `You're already #${joined.position} on the list!`
                : `You're #${joined.position} on the list!`
              : "You're on the list!"}
          </p>
          <p className="mt-1 text-[13px] text-slate-300">
            Share <span className="font-semibold text-emerald-300">dontletitdie.online</span> to unlock the clock faster.
          </p>
          <button
            type="button"
            onClick={copyLink}
            className="mt-3 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,.35)] transition hover:bg-emerald-300"
          >
            {copied ? <Check className="h-4 w-4" strokeWidth={3} /> : <Copy className="h-4 w-4" />}
            {copied ? "Link copied!" : "Copy link"}
          </button>
        </motion.div>
      ) : (
        <form onSubmit={submit} noValidate>
          <label htmlFor="notify-email" className="mb-2 block text-center text-sm font-semibold text-slate-200">
            Join the list and get one email when the clock starts
          </label>
          <div className="flex gap-2">
            <input
              id="notify-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? "notify-error" : "notify-note"}
              className="h-12 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 text-[16px] text-white placeholder:text-slate-500 focus:border-emerald-400/70 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,.35)] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" strokeWidth={2.6} />}
              Notify me
            </button>
          </div>
          {/* Honeypot: hidden from people, filled in by bots. */}
          <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          {error ? (
            <p id="notify-error" role="alert" className="mt-2 text-center text-[13px] text-red-300">
              {error}
            </p>
          ) : (
            <p id="notify-note" className="mt-2 text-center text-[12px] text-slate-500">
              One email, no spam. See our <a href="/privacy" className="underline hover:text-slate-300">privacy policy</a>.
            </p>
          )}
        </form>
      )}
      <PushLaunchButton />
    </div>
  );
}
