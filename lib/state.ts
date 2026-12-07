import "server-only";
import { getServiceClient } from "./supabase/server";
import type { BattleEvent, Savior, SiteState, Snapshot } from "./types";

const SAVIOR_COLS =
  "id,name,handle,platform,profile_url,youtube_video_id,message,is_mega,paid_cents,saved_with_sec,claimed_at,dethroned_at,held_seconds,clicks";
const EVENT_COLS =
  "id,event_type,actor_name,actor_handle,platform,message,amount_cents,remaining_sec_snapshot,created_at";

/** Full live snapshot read with the service role (hidden rows filtered explicitly). */
export async function getLiveSnapshot(): Promise<Snapshot> {
  const db = getServiceClient();
  const [stateRes, hofRes, eventsRes] = await Promise.all([
    db.from("site_state").select("*").eq("id", 1).single(),
    db
      .from("saviors")
      .select(SAVIOR_COLS)
      .eq("is_hidden", false)
      .not("held_seconds", "is", null)
      .order("held_seconds", { ascending: false })
      .limit(3),
    db
      .from("battle_events")
      .select(EVENT_COLS)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);
  if (stateRes.error) throw new Error(`site_state: ${stateRes.error.message}`);
  if (hofRes.error) throw new Error(`saviors: ${hofRes.error.message}`);
  if (eventsRes.error) throw new Error(`battle_events: ${eventsRes.error.message}`);

  const state = stateRes.data as SiteState;
  let current: Savior | null = null;
  if (state.current_savior_id) {
    const cur = await db
      .from("saviors")
      .select(SAVIOR_COLS)
      .eq("id", state.current_savior_id)
      .eq("is_hidden", false)
      .maybeSingle();
    if (cur.error) throw new Error(`current savior: ${cur.error.message}`);
    current = (cur.data as Savior | null) ?? null;
  }

  return {
    state,
    current,
    hallOfFame: (hofRes.data ?? []) as Savior[],
    events: (eventsRes.data ?? []) as BattleEvent[],
    serverNow: Date.now(),
  };
}
