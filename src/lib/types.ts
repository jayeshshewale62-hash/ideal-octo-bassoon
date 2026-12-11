export type Platform = "youtube" | "instagram" | "x" | "tiktok" | "twitch";
export type EventType = "save" | "mega_save" | "sabotage";
export type ClockStatus = "safe" | "warning" | "critical" | "locked";
export type CheckoutKind = "save" | "mega" | "sabotage";

export const REACTIONS = ["😱", "🔥", "💀", "🙏"] as const;
export type Reaction = (typeof REACTIONS)[number];

export interface SiteState {
  expires_at_ms: number;
  is_locked: boolean;
  current_savior_id: string | null;
  total_saves: number;
  total_sabotages: number;
  total_pool_cents: number;
  total_clicks: number;
  closest_save_sec: number | null;
  closest_save_handle: string | null;
  reactions: Record<string, number>;
  updated_at_ms: number;
  /** Set while the clock is paused (e.g. before launch): the frozen remaining time. */
  paused_remaining_ms: number | null;
}

export interface Savior {
  id: string;
  name: string;
  handle: string;
  platform: Platform;
  profile_url: string;
  /** Featured video reference from lib/video.ts (e.g. "tiktok:7234…"), or null. */
  video_ref: string | null;
  message: string;
  is_mega: boolean;
  paid_cents: number;
  saved_with_sec: number;
  claimed_at_ms: number;
  dethroned_at_ms: number | null;
  held_seconds: number;
  clicks: number;
  /** One of the first 100 saviors ("Early Pioneer" badge, see lib/badges.ts). */
  is_pioneer: boolean;
}

export interface BattleEvent {
  id: string;
  event_type: EventType;
  actor_name: string;
  actor_handle: string;
  platform: Platform;
  message: string;
  amount_cents: number;
  remaining_sec_snapshot: number;
  created_at_ms: number;
}

/** Shape returned by GET /api/state and server-rendered into the page. */
export interface Snapshot {
  serverNowMs: number;
  siteState: SiteState;
  currentSavior: Savior | null;
  longestSurvivors: Savior[];
  recentEvents: BattleEvent[];
  demo: boolean;
  /** Launch-list sign-ups. Counted only while the clock is paused before launch, otherwise null. */
  waitlistCount: number | null;
  /** Sign-ups needed to unlock the clock (PUBLIC_WAITLIST_GOAL, default 100). */
  waitlistGoal: number;
}

export const PRICES_CENTS: Record<CheckoutKind, number> = { save: 200, mega: 1000, sabotage: 100 };

export const CLOCK_DURATION_MS = 60 * 60 * 1000;
export const SABOTAGE_MS = 5 * 60 * 1000;
export const PANIC_FLOOR_MS = 10 * 1000;
