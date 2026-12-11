import type { BattleEvent, Savior, Snapshot } from "./types";

/** Demo-only fixtures, relative to `now` so the stage always feels live. */
export const DEMO_START_MS = 4 * 60 * 1000 + 38 * 1000; // 04:38.0

function savior(p: Partial<Savior> & Pick<Savior, "id" | "name" | "handle" | "platform" | "profile_url">): Savior {
  return {
    video_ref: null,
    is_pioneer: true,
    referred_visits: 0,
    referred_saves: 0,
    season: 1,
    message: "",
    is_mega: false,
    paid_cents: 200,
    saved_with_sec: 4,
    claimed_at_ms: 0,
    dethroned_at_ms: null,
    held_seconds: 0,
    clicks: 0,
    ...p,
  };
}

export function buildDemoSnapshot(now: number): Snapshot {
  const expires = now + DEMO_START_MS;
  const claimed = expires - 50 * 60 * 1000; // 60:00 minus two sabotages → holding 45m 22s

  const current = savior({
    id: "demo-nova",
    name: "Nova Reyes",
    handle: "novaplays",
    platform: "youtube",
    profile_url: "https://www.youtube.com/@YouTube",
    video_ref: "youtube:jNQXAC9IVRw",
    message: "New speedrun drops tonight. Don't you dare let it die 💣",
    is_mega: true,
    paid_cents: 1000,
    saved_with_sec: 9,
    claimed_at_ms: claimed,
    clicks: 2417,
  });

  const past = (id: string, name: string, handle: string, platform: Savior["platform"], url: string, held: number, agoMin: number, mega = false, message = "") =>
    savior({
      id,
      name,
      handle,
      platform,
      profile_url: url,
      message,
      is_mega: mega,
      paid_cents: mega ? 1000 : 200,
      claimed_at_ms: now - agoMin * 60_000 - held * 1000,
      dethroned_at_ms: now - agoMin * 60_000,
      held_seconds: held,
      clicks: 1200 + held,
    });

  const longestSurvivors = [
    past("demo-ghost", "Ghost Latte", "ghostlatte", "tiktok", "https://www.tiktok.com/@tiktok", 58 * 60 + 41, 410, true, "lofi beats to survive the apocalypse to ☕"),
    past("demo-priya", "Pixel Priya", "pixelpriya", "instagram", "https://www.instagram.com/instagram", 52 * 60 + 10, 190, false, "pixel art commissions open 🎨"),
    past("demo-dex", "Dex Vance", "dexvance", "x", "https://x.com/x", 49 * 60 + 3, 95, false, "ratio the timer"),
  ];

  const ev = (id: string, type: BattleEvent["event_type"], name: string, handle: string, platform: BattleEvent["platform"], message: string, snap: number, agoSec: number): BattleEvent => ({
    id,
    event_type: type,
    actor_name: name,
    actor_handle: handle,
    platform,
    message,
    amount_cents: type === "mega_save" ? 1000 : type === "save" ? 200 : 100,
    remaining_sec_snapshot: snap,
    created_at_ms: now - agoSec * 1000,
  });

  const recentEvents: BattleEvent[] = [
    ev("e1", "sabotage", "chaosgoblin", "chaosgoblin", "tiktok", "tick tock nova 💀", 830, 4 * 60 + 12),
    ev("e2", "sabotage", "voidmouse", "voidmouse", "x", "five minutes closer to the void", 1578, 11 * 60 + 40),
    ev("e3", "mega_save", "Nova Reyes", "novaplays", "youtube", current.message, 9, 45 * 60 + 22),
    ev("e4", "sabotage", "lastlaugh", "lastlaugh", "instagram", "see you at zero", 318, 46 * 60 + 15),
    ev("e5", "save", "Juno Park", "junopark", "tiktok", "drawing every save live on stream ✍️", 1502, 69 * 60),
    ev("e6", "save", "Mo Okafor", "mookafor", "youtube", "subscribe or the clock dies", 44, 109 * 60),
    ev("e7", "sabotage", "chaosgoblin", "chaosgoblin", "tiktok", "", 2600, 120 * 60),
    ev("e8", "save", "Dex Vance", "dexvance", "x", "ratio the timer", 2, 144 * 60),
  ];

  return {
    serverNowMs: now,
    demo: true,
    waitlistCount: null,
    waitlistGoal: 100,
    siteState: {
      expires_at_ms: expires,
      is_locked: false,
      paused_remaining_ms: null,
      current_savior_id: current.id,
      total_saves: 312,
      total_sabotages: 97,
      total_pool_cents: 104_700,
      total_clicks: 18_422,
      closest_save_sec: 2,
      closest_save_handle: "dexvance",
      reactions: { "😱": 4210, "🔥": 9133, "💀": 2877, "🙏": 3051 },
      updated_at_ms: now,
      season: 1,
      awaiting_first_save: false,
      season_started_at_ms: now - 6 * 3_600_000,
      next_season_at_ms: null,
    },
    pastSeasons: [],
    currentSavior: current,
    longestSurvivors,
    recentEvents,
  };
}

/** Demo savior lookup for /savior/[id] and /go/[id]. */
export function demoSavior(id: string): Savior | null {
  const snap = buildDemoSnapshot(Date.now());
  return [snap.currentSavior, ...snap.longestSurvivors].find((s) => s?.id === id) ?? null;
}
export const DEMO_SAVIOR_IDS = ["demo-nova", "demo-ghost", "demo-priya", "demo-dex"];
