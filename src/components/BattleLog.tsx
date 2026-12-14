import { AnimatePresence, motion } from "framer-motion";
import { Flag } from "lucide-react";
import { useNowSec } from "@/lib/clock-store";
import { formatAgo, formatMMSS } from "@/lib/format";
import type { BattleEvent } from "@/lib/types";
import { PlatformGlyph } from "./platform";
import { SectionTitle } from "./SaviorSpotlight";

const KIND = {
  save: { tag: "🛡️ SAVE", cls: "border-l-emerald-400 bg-emerald-500/[0.06]", tagCls: "text-emerald-300 bg-emerald-500/15" },
  mega_save: { tag: "👑 MEGA SAVE", cls: "border-l-amber-300 bg-amber-400/[0.07]", tagCls: "text-amber-200 bg-amber-400/15" },
  sabotage: { tag: "💀 SABOTAGE", cls: "border-l-red-500 bg-red-500/[0.06]", tagCls: "text-red-300 bg-red-500/15" },
} as const;

export default function BattleLog({
  events,
  onReport,
  className = "mx-auto w-full max-w-3xl px-3 sm:px-6",
}: {
  events: BattleEvent[];
  onReport?: (e: BattleEvent) => void;
  className?: string;
}) {
  const nowSec = useNowSec();
  return (
    <section id="battle-log" aria-labelledby="log-title" className={`flex flex-col ${className}`}>
      <SectionTitle
        id="log-title"
        kicker="Realtime"
        title="Live battle log"
        right={
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-red-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" /> live
          </span>
        }
      />
      <div className="glass no-scrollbar max-h-[460px] overflow-y-auto rounded-3xl p-2 sm:p-3 lg:min-h-[320px] lg:max-h-none lg:flex-1 lg:basis-0">
        {events.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No battles yet. Make history.</p>}
        <ul className="space-y-1.5">
          <AnimatePresence initial={false}>
            {events.map((e) => {
              const k = KIND[e.event_type];
              return (
                <motion.li
                  key={e.id}
                  layout
                  initial={{ opacity: 0, y: -14, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  className={`group rounded-xl border-l-[3px] px-3 py-2.5 ${k.cls}`}
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wide ${k.tagCls}`}>
                      {k.tag}
                    </span>
                    <PlatformGlyph platform={e.platform} className="h-3 w-3 shrink-0 text-slate-400" />
                    <span className="truncate font-semibold text-white">@{e.actor_handle}</span>
                    <span className="ml-auto shrink-0 font-mono text-[10px] tabular-nums text-slate-500">
                      {formatAgo(e.created_at_ms, nowSec * 1000)}
                    </span>
                    {onReport && (
                      <button
                        type="button"
                        onClick={() => onReport(e)}
                        className="-my-1 shrink-0 rounded p-1 text-slate-600 opacity-60 transition hover:text-red-300 hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100"
                        aria-label={`Report @${e.actor_handle}'s entry`}
                        title="Report"
                      >
                        <Flag className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-3">
                    <p className="min-w-0 truncate text-[13px] text-slate-300">{e.message || <span className="text-slate-600">—</span>}</p>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-400">
                      at <span className="font-extrabold text-white">{formatMMSS(e.remaining_sec_snapshot)}</span> left
                    </span>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </div>
    </section>
  );
}
