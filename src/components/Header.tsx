import { BookOpen, FlaskConical, Volume2, VolumeX } from "lucide-react";
import type { ClockStatus } from "@/lib/types";
import { PushBell } from "./PushToggle";

const STATUS: Record<ClockStatus, { label: string; cls: string; dot: string }> = {
  safe: { label: "SAFE", cls: "border-emerald-400/40 bg-emerald-500/10 text-emerald-300", dot: "bg-emerald-400" },
  warning: { label: "TICKING LOW", cls: "border-amber-400/40 bg-amber-500/10 text-amber-300", dot: "bg-amber-400" },
  critical: { label: "CRITICAL", cls: "border-red-400/50 bg-red-500/15 text-red-300 animate-pulse", dot: "bg-red-500" },
  locked: { label: "SEASON OVER", cls: "border-amber-300/50 bg-amber-300/10 text-amber-200", dot: "bg-amber-300" },
};

/** The dontletitdie.online mark: a bomb whose face is a clock one tick before midnight. Mirrors public/logo.svg. */
const PAUSED = { label: "STARTING SOON", cls: "border-sky-400/40 bg-sky-500/10 text-sky-300", dot: "bg-sky-400 animate-pulse" };

export function BombLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <radialGradient id="dlid-body" cx="36%" cy="30%" r="78%">
          <stop offset="0" stopColor="#334155" />
          <stop offset=".55" stopColor="#0f172a" />
          <stop offset="1" stopColor="#020617" />
        </radialGradient>
        <radialGradient id="dlid-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff7d6" />
          <stop offset=".45" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#f97316" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M43 15.5c2-4.5 6.5-6.5 10-4.8" fill="none" stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="54.5" cy="9.5" r="8.5" fill="url(#dlid-spark)">
        <animate attributeName="r" values="7;9.5;7" dur="0.6s" repeatCount="indefinite" />
      </circle>
      <path d="M54.5 3.2l1.5 4.6 4.6 1.6-4.6 1.6-1.5 4.6-1.6-4.6-4.6-1.6 4.6-1.6z" fill="#fff7d6" />
      <rect x="34.5" y="14" width="12" height="9" rx="2.2" transform="rotate(45 40.5 18.5)" fill="#475569" />
      <circle cx="27" cy="38" r="24" fill="url(#dlid-body)" />
      <circle cx="27" cy="38" r="24" fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="1" />
      <circle cx="27" cy="38" r="18.5" fill="none" stroke="#10b981" strokeWidth="4" strokeDasharray="102 200" strokeLinecap="round" transform="rotate(-90 27 38)" />
      <circle cx="27" cy="38" r="18.5" fill="none" stroke="#ef4444" strokeWidth="4" strokeDasharray="7 200" strokeDashoffset="-107" strokeLinecap="round" transform="rotate(-90 27 38)" />
      <line x1="27" y1="38" x2="23.6" y2="24.8" stroke="#f8fafc" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="27" cy="38" r="3.2" fill="#f8fafc" />
      <ellipse cx="17.5" cy="27" rx="5.5" ry="3" transform="rotate(-35 17.5 27)" fill="#fff" opacity=".1" />
    </svg>
  );
}

export default function Header({
  status,
  paused = false,
  soundOn,
  onToggleSound,
  demo,
  onTest,
}: {
  status: ClockStatus;
  paused?: boolean;
  soundOn: boolean;
  onToggleSound: () => void;
  demo: boolean;
  onTest: () => void;
}) {
  const s = paused ? PAUSED : STATUS[status];
  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#05070D]/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <a href="/" className="flex min-w-0 items-center gap-2" aria-label="dontletitdie.online home">
          <BombLogo className="h-9 w-9 shrink-0 sm:h-11 sm:w-11" />
          <span className="truncate font-display text-[15px] font-bold tracking-tightest text-white min-[400px]:text-[17px] sm:text-lg">
            Dontletitdie
          </span>
        </a>
        <span
          className={`ml-1 hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] min-[400px]:inline-flex ${s.cls}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
          {s.label}
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          {demo && (
            <button
              onClick={onTest}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-red-400/40 bg-red-500/10 px-2.5 font-mono text-[11px] text-red-300 transition hover:bg-red-500/20"
              title="Demo: jump the clock to 00:12"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span className="hidden min-[440px]:inline">Test</span> 00:12
            </button>
          )}
          {status !== "locked" && <PushBell />}
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundOn}
            aria-label="Sound"
            title={soundOn ? "Sound on" : "Sound off"}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition ${
              soundOn
                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{soundOn ? "Sound On" : "Sound Off"}</span>
          </button>
          <a
            href="/rules"
            aria-label="Rules"
            className="hidden h-8 items-center min-[440px]:inline-flex gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Rules</span>
          </a>
        </div>
      </div>
    </header>
  );
}
