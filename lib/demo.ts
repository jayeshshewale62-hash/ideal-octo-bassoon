import type { BattleEvent, Savior, Snapshot } from "./types";

/** Demo-only fixtures. Times are relative to `now` so the stage always feels live. */
export const DEMO_START_MS = 4 * 60 * 1000 + 38 * 1000; // 04:38.0

const iso = (ms: number) => new Date(ms).toISOString();

export function buildDemoSnapshot(now: number): Snapshot {
  const expires = now + DEMO_START_MS;
  const claimed = expires - 50 * 60 * 1000; // 60:00 minus two sabotages → holding 45m 22s

  const current: Savior = {
    id: "demo-nova",
    name: "Nova Reyes",
    handle: "novaplays",
    platform: "youtube",
    profile_url: "https://www.youtube.com/@YouTube",
    youtube_video_id: "jNQXAC9IVRw",
    message: "New speedrun drops tonight. Don't you dare let it die 💣",
    is_mega: true,
    paid_cents: 1000,
    saved_with_sec: 9,
    claimed_at: iso(claimed),
    dethroned_at: null,
    held_seconds: null,
    clicks: 2417,
  };

  const hof = (
    id: string,
    name: string,
    handle: string,
    platform: Savior["platform"],
    url: string,
    held: number,
    agoMin: number,
    mega = false,
  ): Savior => ({
    id,
    name,
    handle,
    platform,
    profile_url: url,
    youtube_video_id: null,
    message: "",
    is_mega: mega,
    paid_cents: mega ? 1000 : 200,
    saved_with_sec: 4,
    claimed_at: iso(now - agoMin * 60_000 - held * 1000),
    dethroned_at: iso(now - agoMin * 60_000),
    held_seconds: held,
    clicks: 1200 + held,
  });

  const hallOfFame: Savior[] = [
    hof("demo-ghost", "Ghost Latte", "ghostlatte", "tiktok", "https://www.tiktok.com/@tiktok", 58 * 60 + 41, 410, true),
    hof("demo-priya", "Pixel Priya", "pixelpriya", "instagram", "https://www.instagram.com/instagram", 52 * 60 + 10, 190),
    hof("demo-dex", "Dex Vance", "dexvance", "x", "https://x.com/x", 49 * 60 + 3, 95),
  ];

  const ev = (
    id: string,
    type: BattleEvent["event_type"],
    name: string,
    handle: string,
    platform: BattleEvent["platform"],
    message: string,
    snap: number,
    agoSec: number,
  ): BattleEvent => ({
    id,
    event_type: type,
    actor_name: name,
    actor_handle: handle,
    platform,
    message,
    amount_cents: type === "mega_save" ? 1000 : type === "save" ? 200 : 100,
    remaining_sec_snapshot: snap,
    created_at: iso(now - agoSec * 1000),
  });

  const events: BattleEvent[] = [
    ev("e1", "sabotage", "chaosgoblin", "chaosgoblin", "tiktok", "tick tock nova 💀", 830, 4 * 60 + 12),
    ev("e2", "sabotage", "voidmouse", "voidmouse", "x", "five minutes closer to the void", 1578, 11 * 60 + 40),
    ev("e3", "mega_save", "Nova Reyes", "novaplays", "youtube", "New speedrun drops tonight. Don't you dare let it die 💣", 9, 45 * 60 + 22),
    ev("e4", "sabotage", "lastlaugh", "lastlaugh", "instagram", "see you at zero", 318, 46 * 60 + 15),
    ev("e5", "save", "Juno Park", "junopark", "tiktok", "drawing every save live on stream ✍️", 1502, 69 * 60),
    ev("e6", "save", "Mo Okafor", "mookafor", "youtube", "subscribe or the clock dies", 44, 109 * 60),
    ev("e7", "sabotage", "chaosgoblin", "chaosgoblin", "tiktok", "", 2600, 120 * 60),
    ev("e8", "save", "Dex Vance", "dexvance", "x", "ratio the timer", 2, 144 * 60),
  ];

  return {
    state: {
      expires_at: iso(expires),
      is_locked: false,
      current_savior_id: current.id,
      total_saves: 312,
      total_sabotages: 97,
      total_pool_cents: 104_700,
      total_clicks: 18_422,
      closest_save_sec: 2,
      closest_save_handle: "dexvance",
      reactions: { "😱": 4210, "🔥": 9133, "💀": 2877, "🙏": 3051 },
      updated_at: iso(now),
    },
    current,
    hallOfFame,
    events,
    serverNow: now,
  };
}

/** Demo saviors' outbound URLs, used by /go/[saviorId] in demo mode. */
export function demoSaviorUrl(id: string): string | null {
  const snap = buildDemoSnapshot(Date.now());
  const all = [snap.current, ...snap.hallOfFame].filter(Boolean) as Savior[];
  return all.find((s) => s.id === id)?.profile_url ?? null;
}
