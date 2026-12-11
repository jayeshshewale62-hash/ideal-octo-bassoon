import { motion } from "framer-motion";
import { Crosshair, DollarSign, MousePointerClick, Swords } from "lucide-react";
import { formatCount, formatMMSS, formatUSD } from "@/lib/format";
import type { SiteState } from "@/lib/types";

export default function StatsStrip({ state }: { state: SiteState }) {
  const tiles = [
    {
      icon: Swords,
      label: "Saves / Sabotages",
      value: (
        <>
          <span className="text-emerald-300">{formatCount(state.total_saves)}</span>
          <span className="text-slate-600"> / </span>
          <span className="text-red-300">{formatCount(state.total_sabotages)}</span>
        </>
      ),
      key: `${state.total_saves}-${state.total_sabotages}`,
    },
    {
      icon: Crosshair,
      label: "Closest save",
      value: state.closest_save_sec != null ? formatMMSS(state.closest_save_sec) : "—",
      sub: state.closest_save_handle ? `@${state.closest_save_handle}` : "no saves yet",
      key: `${state.closest_save_sec}`,
    },
    {
      icon: MousePointerClick,
      label: "Clicks sent",
      value: formatCount(state.total_clicks),
      key: `${state.total_clicks}`,
    },
    {
      icon: DollarSign,
      label: "Pool raised",
      value: <span className="gold-text">{formatUSD(state.total_pool_cents)}</span>,
      key: `${state.total_pool_cents}`,
    },
  ];
  return (
    <section id="stats" aria-label={`Season ${state.season} stats`} className="mx-auto w-full max-w-5xl px-3 sm:px-6">
      <p className="mb-2.5 text-center font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500 sm:text-[11px]">
        Season {state.season} stats
      </p>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="glass rounded-2xl p-3.5 sm:p-5">
            <h3 className="sr-only">{t.label}</h3>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 sm:text-[11px]">
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </div>
            <motion.div
              key={t.key}
              initial={{ opacity: 0.3, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 font-mono text-xl font-extrabold tabular-nums text-white sm:text-3xl"
            >
              {t.value}
            </motion.div>
            {t.sub && <div className="mt-0.5 truncate text-xs text-slate-400">{t.sub}</div>}
          </div>
        ))}
      </div>
    </section>
  );
}
