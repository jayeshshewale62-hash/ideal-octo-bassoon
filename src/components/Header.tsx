import { BookOpen, FlaskConical, Volume2, VolumeX } from "lucide-react";
import type { ClockStatus } from "@/lib/types";

const STATUS: Record<ClockStatus, { label: string; cls: string; dot: string }> = {
  safe: { label: "SAFE", cls: "border-emerald-400/40 bg-emerald-500/10 text-emerald-300", dot: "bg-emerald-400" },
  warning: { label: "TICKING LOW", cls: "border-amber-400/40 bg-amber-500/10 text-amber-300", dot: "bg-amber-400" },
  critical: { label: "CRITICAL", cls: "border-red-400/50 bg-red-500/15 text-red-300 animate-pulse", dot: "bg-red-500" },
  locked: { label: "LOCKED FOREVER", cls: "border-amber-300/50 bg-amber-300/10 text-amber-200", dot: "bg-amber-300" },
};

export function BombLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <radialGradient id="bomb-g" cx="35%" cy="35%" r="70%">
          <stop offset="0" stopColor="#475569" />
          <stop offset="1" stopColor="#020617" />
        </radialGradient>
      </defs>
      <circle cx="14" cy="18" r="10.5" fill="url(#bomb-g)" stroke="rgba(255,255,255,.18)" />
      <rect x="18.5" y="6.5" width="5" height="4" rx="1" transform="rotate(40 21 8.5)" fill="#64748b" />
      <path d="M23 6c1.5-2 3.5-2.2 4.8-1" stroke="#cbd5e1" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <circle cx="28" cy="4.6" r="2.2" fill="#fbbf24">
        <animate attributeName="r" values="1.6;2.6;1.6" dur="0.6s" repeatCount="indefinite" />
      </circle>
      <circle cx="10.5" cy="14" r="2.6" fill="#fff" opacity=".22" />
    </svg>
  );
}

export default function Header({
  status,
  soundOn,
  onToggleSound,
  demo,
  onTest,
}: {
  status: ClockStatus;
  soundOn: boolean;
  onToggleSound: () => void;
  demo: boolean;
  onTest: () => void;
}) {
  const s = STATUS[status];
  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#05070D]/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <a href="/" className="flex min-w-0 items-center gap-2" aria-label="dontletitdie.online home">
          <BombLogo className="h-6 w-6 shrink-0 sm:h-7 sm:w-7" />
          <span className="truncate font-display text-[15px] font-bold tracking-tightest text-white min-[400px]:text-[17px] sm:text-lg">
            dontletitdie<span className="text-slate-500">.online</span>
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
          <button
            onClick={onToggleSound}
            aria-pressed={soundOn}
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
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Rules</span>
          </a>
        </div>
      </div>
    </header>
  );
}
