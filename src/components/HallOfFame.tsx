import { motion } from "framer-motion";
import { ArrowUpRight, Flame, Trophy } from "lucide-react";
import { useNowSec } from "@/lib/clock-store";
import { formatDuration } from "@/lib/format";
import { BADGES, earnedBadges } from "@/lib/badges";
import type { Savior } from "@/lib/types";
import { PlatformGlyph } from "./platform";
import { Avatar, SectionTitle } from "./SaviorSpotlight";

const TIERS = [
  {
    rank: 1,
    label: "Gold",
    medal: "🥇",
    h: "h-28 sm:h-36",
    ring: "border-amber-300/50",
    plinth: "from-amber-300/40 via-amber-500/15 to-transparent",
    text: "gold-text",
  },
  {
    rank: 2,
    label: "Silver",
    medal: "🥈",
    h: "h-20 sm:h-28",
    ring: "border-slate-300/40",
    plinth: "from-slate-200/30 via-slate-400/10 to-transparent",
    text: "text-slate-200",
  },
  {
    rank: 3,
    label: "Bronze",
    medal: "🥉",
    h: "h-14 sm:h-20",
    ring: "border-orange-400/40",
    plinth: "from-orange-400/30 via-orange-700/10 to-transparent",
    text: "text-orange-300",
  },
];

function RecordProgress({ current, record, locked, endAt }: { current: Savior; record: number; locked: boolean; endAt: number }) {
  const nowSec = useNowSec();
  const end = locked ? endAt : nowSec * 1000;
  const held = Math.max(0, (end - current.claimed_at_ms) / 1000);
  const pct = record > 0 ? Math.min(100, (held / record) * 100) : 100;
  const beating = held > record;
  return (
    <div className="glass mt-4 rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-400">
          <span className="font-semibold text-white">@{current.handle}</span> vs. the #1 survival record
        </span>
        <span className={`inline-flex items-center gap-1 font-mono font-extrabold ${beating ? "text-amber-300" : "text-slate-300"}`}>
          {beating && <Flame className="h-3.5 w-3.5" />}
          {beating ? "NEW RECORD PACE" : `${pct.toFixed(0)}%`}
        </span>
      </div>
      <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div
          className={`h-full rounded-full ${
            beating
              ? "bg-gradient-to-r from-amber-500 via-amber-300 to-yellow-100 shadow-[0_0_14px_rgba(251,191,36,.8)]"
              : "bg-gradient-to-r from-emerald-600 to-emerald-300 shadow-[0_0_12px_rgba(16,185,129,.6)]"
          }`}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-500">
        <span>{formatDuration(held)} held</span>
        <span>record {formatDuration(record)}</span>
      </div>
    </div>
  );
}

export default function HallOfFame({
  saviors,
  current,
  locked,
  endAt,
}: {
  saviors: Savior[];
  current: Savior | null;
  locked: boolean;
  endAt: number;
}) {
  const podium = [1, 0, 2]; // silver · gold · bronze
  return (
    <section id="hall-of-fame" aria-labelledby="hof-title" className="mx-auto w-full max-w-3xl px-3 sm:px-6">
      <SectionTitle
        id="hof-title"
        kicker="Hall of fame"
        title="Longest survivors"
        right={<Trophy className="h-5 w-5 text-amber-300/80" />}
      />
      <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
        {podium.map((idx) => {
          const s = saviors[idx];
          const t = TIERS[idx];
          return (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * idx }}
              className="flex flex-col items-center"
            >
              <a
                href={s ? `/savior/${s.id}` : undefined}
                aria-label={s ? `#${t.rank} @${s.handle}, survived ${formatDuration(s.held_seconds)}. View savior profile` : undefined}
                className={`glass group block w-full rounded-2xl border ${t.ring} p-2.5 text-center transition ${s ? "hover:-translate-y-0.5 hover:border-white/30" : ""} sm:p-4`}
              >
                <div className="text-2xl sm:text-3xl">{t.medal}</div>
                {s ? (
                  <>
                    <div className="mt-2 flex justify-center">
                      <Avatar savior={s} size={40} />
                    </div>
                    <div className="mt-2 flex items-center justify-center gap-1 truncate text-[12px] font-semibold text-white sm:text-sm">
                      <PlatformGlyph platform={s.platform} className="h-3 w-3 shrink-0 text-slate-400" />
                      <span className="truncate">@{s.handle}</span>
                    </div>
                    <div className={`mt-1 font-mono text-sm font-extrabold tabular-nums sm:text-lg ${t.text}`}>
                      {formatDuration(s.held_seconds)}
                    </div>
                    <div className="mt-1 flex min-h-[16px] justify-center gap-0.5 text-[12px]" aria-hidden>
                      {earnedBadges(s).map((b) => (
                        <span key={b} title={BADGES[b].label}>
                          {BADGES[b].emoji}
                        </span>
                      ))}
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-400 transition group-hover:text-white sm:text-[11px]">
                      View profile <ArrowUpRight className="h-3 w-3" />
                    </div>
                  </>
                ) : (
                  <div className="mt-3 pb-2 text-[11px] text-slate-500">Unclaimed</div>
                )}
              </a>
              <div
                className={`relative mt-2 w-[88%] rounded-t-xl border-x border-t border-white/10 bg-gradient-to-b ${t.plinth} ${t.h}`}
              >
                <span className="absolute inset-x-0 top-2 text-center font-display text-2xl font-bold text-white/70 sm:text-4xl">
                  {t.rank}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>
      <div className="h-px w-full bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      {current && <RecordProgress current={current} record={saviors[0]?.held_seconds ?? 0} locked={locked} endAt={endAt} />}
    </section>
  );
}
