import { Flag } from "lucide-react";
import { formatCount, formatDuration, formatMMSS, formatUSD } from "@/lib/format";
import type { SeasonSummary } from "@/lib/types";
import { SectionTitle } from "./SaviorSpotlight";

const plural = (n: number, word: string) => `${formatCount(n)} ${word}${n === 1 ? "" : "s"}`;

/** Finished seasons, newest first: how long each lasted and who held on last. */
export default function SeasonsArchive({ seasons }: { seasons: SeasonSummary[] }) {
  if (!seasons.length) return null;
  return (
    <section id="seasons" aria-labelledby="seasons-title" className="mx-auto w-full max-w-3xl px-3 sm:px-6">
      <SectionTitle id="seasons-title" kicker="Past seasons" title="Every clock that died" right={<Flag className="h-5 w-5 text-slate-400" />} />
      <ol className="space-y-2.5">
        {seasons.map((s) => {
          const lasted = s.started_at_ms ? Math.max(0, Math.floor((s.ended_at_ms - s.started_at_ms) / 1000)) : null;
          return (
            <li key={s.number} className="glass flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl px-4 py-3 sm:px-5">
              <span className="font-mono text-xs font-extrabold uppercase tracking-[0.18em] text-amber-200">Season {s.number}</span>
              <span className="text-sm text-slate-300">
                {lasted != null ? (
                  <>
                    Lasted <b className="font-mono text-white">{formatDuration(lasted)}</b>
                  </>
                ) : (
                  "Ended"
                )}
                {" · "}
                {plural(s.total_saves, "save")} · {plural(s.total_sabotages, "sabotage")} · {formatUSD(s.total_pool_cents)} raised
                {s.closest_save_sec != null && s.closest_save_handle && (
                  <>
                    {" · "}closest save {formatMMSS(s.closest_save_sec)} by @{s.closest_save_handle}
                  </>
                )}
              </span>
              {s.final_savior && (
                <a href={`/savior/${s.final_savior.id}`} className="ml-auto text-sm font-semibold text-amber-200 hover:text-amber-100">
                  👑 Final Savior @{s.final_savior.handle}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
