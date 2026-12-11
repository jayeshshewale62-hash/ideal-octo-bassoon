import { BADGE_ORDER, BADGES, type BadgeId } from "@/lib/badges";

/**
 * Status badge chips. Renders as static HTML in Astro pages (no client JS needed).
 * showLocked: also list the ones not earned yet, dimmed, so visitors see what can be unlocked.
 */
export default function SaviorBadges({
  earned,
  size = "sm",
  showLocked = false,
  className = "",
}: {
  earned: BadgeId[];
  size?: "xs" | "sm" | "md";
  showLocked?: boolean;
  className?: string;
}) {
  const ids = showLocked ? BADGE_ORDER : BADGE_ORDER.filter((id) => earned.includes(id));
  if (!ids.length) return null;
  const sz =
    size === "md" ? "gap-1.5 px-2.5 py-1 text-[12px]" : size === "sm" ? "gap-1 px-2 py-0.5 text-[11px]" : "gap-0.5 px-1.5 py-px text-[10px]";
  return (
    <ul className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="Savior badges">
      {ids.map((id) => {
        const b = BADGES[id];
        const has = earned.includes(id);
        return (
          <li
            key={id}
            title={`${b.label}: ${b.how}${has ? "" : " (not unlocked)"}`}
            className={`inline-flex items-center rounded-full border font-semibold ${sz} ${
              has ? b.cls : "border-white/10 bg-white/[0.02] text-slate-500 grayscale"
            }`}
          >
            <span aria-hidden>{has ? b.emoji : "🔒"}</span>
            <span>{b.label}</span>
            <span className="sr-only">{has ? " (earned)" : " (locked)"}</span>
          </li>
        );
      })}
    </ul>
  );
}
