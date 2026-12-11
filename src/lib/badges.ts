import { CLOCK_DURATION_MS, type Savior } from "./types";

/**
 * Status badges a savior unlocks for free, all computed from data the clock already keeps:
 *   pioneer    one of the first 100 saviors (saviors.claimed_at_ms rank, see db.ts SAVIOR_COLS)
 *   clutch     saved with under 1:00 on the clock (saved_with_sec)
 *   full_hour  held the spotlight for the full 60 minutes (held_seconds, or the live hold)
 *   mega       paid for a $10 Mega save (is_mega)
 *   recruiter  someone who arrived through their share link went on to save the clock (referred_saves)
 */
export type BadgeId = "pioneer" | "clutch" | "full_hour" | "mega" | "recruiter";

export const PIONEER_LIMIT = 100;
export const CLUTCH_UNDER_SEC = 60;
export const FULL_HOUR_SEC = CLOCK_DURATION_MS / 1000;

export interface BadgeMeta {
  id: BadgeId;
  emoji: string;
  label: string;
  /** How it is earned, shown on profile pages and in tooltips. */
  how: string;
  /** Tailwind classes for the chip. */
  cls: string;
}

export const BADGES: Record<BadgeId, BadgeMeta> = {
  pioneer: {
    id: "pioneer",
    emoji: "🚀",
    label: "Early Pioneer",
    how: `One of the first ${PIONEER_LIMIT} saviors`,
    cls: "border-sky-300/40 bg-sky-400/10 text-sky-200",
  },
  clutch: {
    id: "clutch",
    emoji: "⚡",
    label: "Clutch Save",
    how: "Reset the clock with under 01:00 left",
    cls: "border-red-300/40 bg-red-500/10 text-red-200",
  },
  full_hour: {
    id: "full_hour",
    emoji: "⏳",
    label: "Full Hour Survivor",
    how: "Held the spotlight for a full 60 minutes",
    cls: "border-emerald-300/40 bg-emerald-400/10 text-emerald-200",
  },
  mega: {
    id: "mega",
    emoji: "👑",
    label: "Mega Savior",
    how: "Claimed the clock with a $10 Mega save",
    cls: "border-amber-300/50 bg-amber-400/15 text-amber-200",
  },
  recruiter: {
    id: "recruiter",
    emoji: "📣",
    label: "Recruiter",
    how: "Shared their link and someone it brought in saved the clock",
    cls: "border-fuchsia-300/40 bg-fuchsia-400/10 text-fuchsia-200",
  },
};

export const BADGE_ORDER: BadgeId[] = ["mega", "full_hour", "clutch", "recruiter", "pioneer"];

/**
 * The badges a savior has earned. `heldSec` is how long they have held the spotlight so far
 * (pass the live value for the current savior; dethroned saviors use held_seconds).
 */
export function earnedBadges(s: Pick<Savior, "is_mega" | "is_pioneer" | "saved_with_sec" | "held_seconds"> & Partial<Pick<Savior, "referred_saves">>, heldSec = s.held_seconds): BadgeId[] {
  const out: BadgeId[] = [];
  if (s.is_mega) out.push("mega");
  if (Math.max(heldSec, s.held_seconds) >= FULL_HOUR_SEC) out.push("full_hour");
  if (s.saved_with_sec < CLUTCH_UNDER_SEC) out.push("clutch");
  if ((s.referred_saves ?? 0) >= 1) out.push("recruiter");
  if (s.is_pioneer) out.push("pioneer");
  return out;
}
