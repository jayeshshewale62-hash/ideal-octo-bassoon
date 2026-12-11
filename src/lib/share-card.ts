import { BADGES, type BadgeId } from "./badges";
import { formatCount, formatDuration, formatMMSS } from "./format";
import { PLATFORM_LABEL } from "./platforms";
import type { Savior } from "./types";

/**
 * The savior "share card": plain lines a creator can paste into a YouTube Community post, X or
 * Discord. The profile URL goes last (added by the page) so link previews pick it up.
 */
export function shareCardLines(s: Savior, o: { heldSec: number; holding: boolean; gold: boolean; earned: BadgeId[] }): string[] {
  const clicks = `${formatCount(s.clicks)} ${s.clicks === 1 ? "click" : "clicks"}`;
  const lines = [
    `${o.gold ? "👑" : "🛡️"} I ${o.holding ? "am holding" : "held"} the internet's 60-minute clock on dontletitdie.online`,
    `⏱️ ${o.holding ? "Holding" : "Held"} the spotlight for ${formatDuration(o.heldSec)}`,
    `🖱️ ${clicks} sent to my ${PLATFORM_LABEL[s.platform]}`,
    `🛟 Saved it with ${formatMMSS(s.saved_with_sec)} left`,
  ];
  if (o.earned.length) lines.push(`🏅 ${o.earned.map((b) => `${BADGES[b].emoji} ${BADGES[b].label}`).join(" · ")}`);
  return lines;
}

export function shareTweetText(s: Savior, o: { heldSec: number; holding: boolean }): string {
  const clicks = `${formatCount(s.clicks)} ${s.clicks === 1 ? "click" : "clicks"}`;
  return `I ${o.holding ? "am holding" : "held"} the internet's 60-minute clock for ${formatDuration(o.heldSec)} and sent ${clicks} my way 💣 @${s.handle} on dontletitdie.online`;
}
