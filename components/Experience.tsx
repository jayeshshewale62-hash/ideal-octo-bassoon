"use client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { FlaskConical } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { sound } from "@/lib/audio";
import { ClockContext, ClockStore, statusFor, useClockOf } from "@/lib/clock-store";
import { formatMMSS } from "@/lib/format";
import { getBrowserClient } from "@/lib/supabase/browser";
import {
  CLOCK_DURATION_MS,
  PANIC_FLOOR_MS,
  PRICES_CENTS,
  REACTIONS,
  SABOTAGE_MS,
  type BattleEvent,
  type Reaction,
  type Savior,
  type SiteState,
  type Snapshot,
} from "@/lib/types";
import type { SabotageInput, SaveInput } from "@/lib/validate";
import Ambient from "./Ambient";
import BattleLog from "./BattleLog";
import CountdownStage, { type Delta, type Floater, type Shock } from "./CountdownStage";
import HallOfFame from "./HallOfFame";
import Header from "./Header";
import RulesModal from "./RulesModal";
import SabotageModal from "./SabotageModal";
import SaveModal from "./SaveModal";
import SaviorSpotlight from "./SaviorSpotlight";
import ShareModal, { type ShareData } from "./ShareModal";
import StatsStrip from "./StatsStrip";

type Banner = { id: number; text: string; tone: "emerald" | "gold" | "crimson" | "mono" };

let uid = 1;
const nextId = () => uid++;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export default function Experience({ initial, demo }: { initial: Snapshot; demo: boolean }) {
  const [store] = useState(
    () => new ClockStore(Date.parse(initial.state.expires_at), initial.state.is_locked, initial.serverNow),
  );
  const [snap, setSnap] = useState<Snapshot>(initial);
  const status = useClockOf(store, (r) => statusFor(r));
  const locked = status === "locked";

  const [soundOn, setSoundOn] = useState(false);
  const [watchers, setWatchers] = useState(demo ? 148 : 1);
  const [saveModal, setSaveModal] = useState<{ open: boolean; tier: "save" | "mega" }>({ open: false, tier: "save" });
  const [sabotageOpen, setSabotageOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [share, setShare] = useState<{ open: boolean; data: ShareData | null }>({ open: false, data: null });

  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [shocks, setShocks] = useState<Shock[]>([]);
  const [deltas, setDeltas] = useState<Delta[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [flashId, setFlashId] = useState(0);
  const shake = useAnimationControls();

  const roomRef = useRef<RealtimeChannel | null>(null);
  const pendingReactions = useRef<Record<string, number>>({});
  const seenEvents = useRef(new Set(initial.events.map((e) => e.id)));

  // ── Keep the clock store in sync with authoritative state ──────────
  useEffect(() => {
    store.set({ expiresAt: Date.parse(snap.state.expires_at), locked: snap.state.is_locked });
  }, [store, snap.state.expires_at, snap.state.is_locked]);

  // ── Server time sync (RTT-corrected offset, zero local drift) ──────
  useEffect(() => {
    const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    const arrival = nav ? performance.timeOrigin + nav.responseStart : Date.now();
    store.set({ offset: initial.serverNow - arrival });

    let cancelled = false;
    async function sync() {
      let best: { rtt: number; offset: number } | null = null;
      for (let i = 0; i < 3; i++) {
        try {
          const t0 = Date.now();
          const res = await fetch("/api/time", { cache: "no-store" });
          const { now } = (await res.json()) as { now: number };
          const t1 = Date.now();
          const rtt = t1 - t0;
          const offset = now - (t0 + rtt / 2);
          if (!best || rtt < best.rtt) best = { rtt, offset };
        } catch {}
      }
      if (best && !cancelled) store.set({ offset: best.offset });
    }
    void sync();
    const id = setInterval(sync, 60_000);
    const onVis = () => document.visibilityState === "visible" && void sync();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [store, initial.serverNow]);

  // ── Effects primitives ─────────────────────────────────────────────
  const spawn = useCallback((emoji: string, n = 1, opts?: { burst?: boolean }) => {
    const items: Floater[] = Array.from({ length: n }, () => ({
      id: nextId(),
      emoji,
      x: opts?.burst ? rand(0.3, 0.7) : rand(0.06, 0.9),
      drift: rand(-70, 70),
      dur: opts?.burst ? rand(1.4, 2.4) : rand(2.6, 4.2),
      size: opts?.burst ? rand(26, 46) : rand(24, 40),
      rise: opts?.burst ? rand(220, 420) : rand(300, 520),
    }));
    setFloaters((f) => [...f, ...items].slice(-48));
  }, []);

  const showBanner = useCallback((text: string, tone: Banner["tone"]) => {
    const id = nextId();
    setBanner({ id, text, tone });
    setTimeout(() => setBanner((b) => (b?.id === id ? null : b)), 5200);
  }, []);

  const fireConfetti = useCallback(async (mega: boolean) => {
    const confetti = (await import("canvas-confetti")).default;
    const colors = mega ? ["#FBBF24", "#FDE68A", "#F59E0B", "#ffffff"] : ["#10B981", "#34D399", "#FBBF24", "#ffffff"];
    confetti({ particleCount: mega ? 160 : 110, spread: 90, startVelocity: 48, origin: { y: 0.35 }, colors, scalar: 1.05 });
    setTimeout(() => {
      confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.6 }, colors });
      confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.6 }, colors });
    }, 180);
  }, []);

  /** Turns a battle event into choreography on every screen. */
  const playEvent = useCallback(
    (ev: BattleEvent) => {
      const left = formatMMSS(ev.remaining_sec_snapshot);
      if (ev.event_type === "sabotage") {
        void shake.start({ x: [0, -12, 11, -9, 8, -5, 3, 0], y: [0, 4, -3, 3, -2, 1, 0, 0], transition: { duration: 0.35 } });
        setFlashId(nextId());
        const cut = ev.remaining_sec_snapshot * 1000 <= PANIC_FLOOR_MS
          ? 0
          : Math.min(SABOTAGE_MS, ev.remaining_sec_snapshot * 1000 - PANIC_FLOOR_MS);
        setDeltas((d) => [...d, { id: nextId(), text: cut ? `-${formatMMSS(cut / 1000)}` : "FLOOR HELD" }]);
        spawn("💀", 12, { burst: true });
        sound.thud();
        showBanner(`💀 @${ev.actor_handle} SABOTAGED THE CLOCK${cut ? ` — ${formatMMSS(cut / 1000)} SHAVED` : ""}!`, "crimson");
      } else {
        const mega = ev.event_type === "mega_save";
        setShocks((s) => [...s, { id: nextId(), color: mega ? "#FBBF24" : "#10B981" }]);
        void fireConfetti(mega);
        sound.chime(mega);
        showBanner(
          mega
            ? `👑 @${ev.actor_handle} CLAIMED MEGA SAVIOR WITH ${left} LEFT!`
            : `⚡ @${ev.actor_handle} SAVED THE CLOCK WITH ${left} LEFT!`,
          mega ? "gold" : "emerald",
        );
      }
    },
    [shake, spawn, showBanner, fireConfetti],
  );
  const playEventRef = useRef(playEvent);
  playEventRef.current = playEvent;

  // ── Countdown ticks (≤15s, higher pitch ≤5s) + death moment ────────
  useEffect(() => {
    let last = -1;
    return store.subscribe(() => {
      const s = Math.ceil(store.remaining() / 1000);
      if (s !== last) {
        if (last !== -1 && s > 0 && s <= 15) sound.tick(s <= 5);
        last = s;
      }
    });
  }, [store]);

  const prevStatus = useRef(status);
  useEffect(() => {
    if (prevStatus.current !== "locked" && status === "locked" && prevStatus.current) {
      sound.thud();
      showBanner(
        snap.current ? `🔒 THE CLOCK DIED. @${snap.current.handle} IS IMMORTALIZED FOREVER.` : "🔒 THE CLOCK DIED.",
        "mono",
      );
      void import("canvas-confetti").then(({ default: c }) =>
        c({ particleCount: 140, spread: 120, origin: { y: 0.3 }, colors: ["#FBBF24", "#e2e8f0", "#94a3b8"] }),
      );
    }
    prevStatus.current = status;
  }, [status, showBanner, snap.current]);

  // ── LIVE: Supabase Realtime (Postgres Changes + Presence + Broadcast) ──
  const refetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refetch = useCallback(() => {
    if (demo) return;
    if (refetchTimer.current) clearTimeout(refetchTimer.current);
    refetchTimer.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        if (!res.ok) return;
        const next = (await res.json()) as Snapshot;
        if (!next?.state) return;
        next.events.forEach((e) => seenEvents.current.add(e.id));
        setSnap(next);
      } catch {}
    }, 350);
  }, [demo]);

  useEffect(() => {
    if (demo) return;
    const sb = getBrowserClient();
    if (!sb) return;

    const db = sb
      .channel("dontletitdie-db")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "site_state" }, (p) => {
        const row = p.new as SiteState;
        setSnap((s) => {
          if (row.current_savior_id !== s.state.current_savior_id) refetch();
          return { ...s, state: { ...s.state, ...row } };
        });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "battle_events" }, (p) => {
        const ev = p.new as BattleEvent;
        if (seenEvents.current.has(ev.id)) return;
        seenEvents.current.add(ev.id);
        setSnap((s) => ({ ...s, events: [ev, ...s.events].slice(0, 40) }));
        playEventRef.current(ev);
        refetch();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "saviors" }, (p) => {
        const row = p.new as Savior;
        setSnap((s) => (s.current && s.current.id === row.id ? { ...s, current: { ...s.current, clicks: row.clicks } } : s));
      })
      .subscribe((st) => {
        if (st === "SUBSCRIBED") refetch();
      });

    const key = Math.random().toString(36).slice(2);
    const room = sb.channel("dontletitdie-room", { config: { presence: { key }, broadcast: { self: false } } });
    room
      .on("presence", { event: "sync" }, () => setWatchers(Math.max(1, Object.keys(room.presenceState()).length)))
      .on("broadcast", { event: "react" }, ({ payload }) => {
        const e = (payload as { e?: string })?.e;
        if (e && (REACTIONS as readonly string[]).includes(e)) spawn(e);
      })
      .subscribe(async (st) => {
        if (st === "SUBSCRIBED") await room.track({ at: Date.now() });
      });
    roomRef.current = room;

    // Safety net if a websocket silently drops.
    const poll = setInterval(() => document.visibilityState === "visible" && refetch(), 20_000);
    // Batch reaction persistence.
    const flush = setInterval(() => {
      const counts = pendingReactions.current;
      if (!Object.keys(counts).length) return;
      pendingReactions.current = {};
      void fetch("/api/react", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ counts }),
        keepalive: true,
      }).catch(() => {});
    }, 4000);

    return () => {
      clearInterval(poll);
      clearInterval(flush);
      void sb.removeChannel(db);
      void sb.removeChannel(room);
      roomRef.current = null;
    };
  }, [demo, refetch, spawn]);

  // ── DEMO: ambient crowd + watcher drift ────────────────────────────
  useEffect(() => {
    if (!demo) return;
    const w = setInterval(() => setWatchers((n) => Math.max(90, Math.round(n + rand(-4, 5)))), 2500);
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      const crit = statusFor(store.remaining()) === "critical";
      const pool = crit ? ["😱", "😱", "🙏", "💀", "🔥"] : ["🔥", "🔥", "😱", "🙏", "💀"];
      if (statusFor(store.remaining()) !== "locked") spawn(pool[Math.floor(Math.random() * pool.length)]);
      t = setTimeout(loop, crit ? rand(250, 700) : rand(900, 2200));
    };
    t = setTimeout(loop, 1200);
    return () => {
      clearInterval(w);
      clearTimeout(t);
    };
  }, [demo, store, spawn]);

  // ── Return from checkout → viral share card ───────────────────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const saved = params.get("saved") === "1";
    const sabotaged = params.get("sabotaged") === "1";
    if (!saved && !sabotaged) return;
    const handle = (params.get("h") || "you").replace(/[^A-Za-z0-9_.]/g, "").slice(0, 30) || "you";
    const kind: ShareData["kind"] = sabotaged ? "sabotage" : params.get("k") === "mega" ? "mega" : "save";
    window.history.replaceState(null, "", window.location.pathname);
    setShare({ open: true, data: { kind, handle, remainingSec: null, pending: !demo } });
    if (demo) return;

    let tries = 0;
    let cancelled = false;
    const types = kind === "sabotage" ? ["sabotage"] : kind === "mega" ? ["mega_save"] : ["save"];
    const look = async () => {
      if (cancelled) return;
      tries++;
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        const s = (await res.json()) as Snapshot;
        const ev = s.events?.find(
          (e) =>
            e.actor_handle.toLowerCase() === handle.toLowerCase() &&
            types.includes(e.event_type) &&
            Date.now() - Date.parse(e.created_at) < 15 * 60_000,
        );
        if (ev) {
          setShare((sh) => (sh.data ? { ...sh, data: { ...sh.data, remainingSec: ev.remaining_sec_snapshot, pending: false } } : sh));
          return;
        }
      } catch {}
      if (tries < 15) setTimeout(look, 2000);
      else setShare((sh) => (sh.data ? { ...sh, data: { ...sh.data, pending: false } } : sh));
    };
    void look();
    return () => {
      cancelled = true;
    };
  }, [demo]);

  // ── Actions ────────────────────────────────────────────────────────
  const onReact = useCallback(
    (e: Reaction) => {
      spawn(e);
      sound.pop();
      setSnap((s) => ({
        ...s,
        state: { ...s.state, reactions: { ...s.state.reactions, [e]: (s.state.reactions[e] ?? 0) + 1 } },
      }));
      if (!demo) {
        pendingReactions.current[e] = Math.min(10, (pendingReactions.current[e] ?? 0) + 1);
        void roomRef.current?.send({ type: "broadcast", event: "react", payload: { e } });
      }
    },
    [demo, spawn],
  );

  const demoSave = useCallback(
    (input: SaveInput) => {
      if (statusFor(store.remaining()) === "locked") return;
      const now = store.now();
      const remainingSec = Math.floor(store.remaining() / 1000);
      const mega = input.kind === "mega";
      const savior: Savior = {
        id: `demo-${nextId()}-${Date.now()}`,
        name: input.name,
        handle: input.handle,
        platform: input.platform,
        profile_url: input.profileUrl,
        youtube_video_id: input.youtubeVideoId,
        message: input.message,
        is_mega: mega,
        paid_cents: PRICES_CENTS[input.kind],
        saved_with_sec: remainingSec,
        claimed_at: new Date(now).toISOString(),
        dethroned_at: null,
        held_seconds: null,
        clicks: 0,
      };
      const ev: BattleEvent = {
        id: `demo-ev-${nextId()}`,
        event_type: mega ? "mega_save" : "save",
        actor_name: input.name,
        actor_handle: input.handle,
        platform: input.platform,
        message: input.message,
        amount_cents: PRICES_CENTS[input.kind],
        remaining_sec_snapshot: remainingSec,
        created_at: new Date(now).toISOString(),
      };
      setSnap((s) => {
        let hof = s.hallOfFame;
        if (s.current) {
          const held = Math.floor((now - Date.parse(s.current.claimed_at)) / 1000);
          const out = { ...s.current, dethroned_at: new Date(now).toISOString(), held_seconds: held };
          hof = [...hof, out].sort((a, b) => (b.held_seconds ?? 0) - (a.held_seconds ?? 0)).slice(0, 3);
        }
        const closer = s.state.closest_save_sec == null || remainingSec < s.state.closest_save_sec;
        return {
          ...s,
          current: savior,
          hallOfFame: hof,
          events: [ev, ...s.events].slice(0, 40),
          state: {
            ...s.state,
            expires_at: new Date(now + CLOCK_DURATION_MS).toISOString(),
            current_savior_id: savior.id,
            total_saves: s.state.total_saves + 1,
            total_pool_cents: s.state.total_pool_cents + PRICES_CENTS[input.kind],
            closest_save_sec: closer ? remainingSec : s.state.closest_save_sec,
            closest_save_handle: closer ? input.handle : s.state.closest_save_handle,
          },
        };
      });
      setSaveModal((m) => ({ ...m, open: false }));
      playEvent(ev);
      setTimeout(
        () => setShare({ open: true, data: { kind: input.kind, handle: input.handle, remainingSec, pending: false } }),
        1900,
      );
    },
    [store, playEvent],
  );

  const demoSabotage = useCallback(
    (input: SabotageInput) => {
      if (statusFor(store.remaining()) === "locked") return;
      const now = store.now();
      const remainingMs = store.remaining();
      const ev: BattleEvent = {
        id: `demo-ev-${nextId()}`,
        event_type: "sabotage",
        actor_name: input.name,
        actor_handle: input.handle,
        platform: input.platform,
        message: input.message,
        amount_cents: PRICES_CENTS.sabotage,
        remaining_sec_snapshot: Math.floor(remainingMs / 1000),
        created_at: new Date(now).toISOString(),
      };
      setSnap((s) => {
        const exp = Date.parse(s.state.expires_at);
        const nextExp = remainingMs > PANIC_FLOOR_MS ? Math.max(exp - SABOTAGE_MS, now + PANIC_FLOOR_MS) : exp;
        return {
          ...s,
          events: [ev, ...s.events].slice(0, 40),
          state: {
            ...s.state,
            expires_at: new Date(nextExp).toISOString(),
            total_sabotages: s.state.total_sabotages + 1,
            total_pool_cents: s.state.total_pool_cents + PRICES_CENTS.sabotage,
          },
        };
      });
      setSabotageOpen(false);
      playEvent(ev);
    },
    [store, playEvent],
  );

  const demoTest = useCallback(() => {
    const now = store.now();
    setSnap((s) => ({
      ...s,
      state: { ...s.state, is_locked: false, expires_at: new Date(now + 12_000).toISOString() },
    }));
  }, [store]);

  const onVisit = useCallback(() => {
    if (!demo) return;
    setSnap((s) =>
      s.current
        ? { ...s, current: { ...s.current, clicks: s.current.clicks + 1 }, state: { ...s.state, total_clicks: s.state.total_clicks + 1 } }
        : s,
    );
  }, [demo]);

  const toggleSound = useCallback(() => {
    setSoundOn((on) => {
      sound.setEnabled(!on);
      return !on;
    });
  }, []);

  const bannerTone = {
    emerald: "border-emerald-400/50 bg-emerald-500/15 text-emerald-100 shadow-[0_0_40px_-8px_rgba(16,185,129,.7)]",
    gold: "border-amber-300/60 bg-amber-400/15 text-amber-100 shadow-[0_0_40px_-8px_rgba(251,191,36,.8)]",
    crimson: "border-red-400/60 bg-red-500/20 text-red-100 shadow-[0_0_40px_-8px_rgba(239,68,68,.8)]",
    mono: "border-white/30 bg-white/10 text-white",
  };

  const expiresMs = Date.parse(snap.state.expires_at);

  return (
    <ClockContext.Provider value={store}>
      <Ambient status={status} />

      {demo && (
        <div className="relative z-50 flex items-center justify-center gap-2 border-b border-amber-300/20 bg-amber-400/[0.08] px-3 py-1.5 text-center text-[11px] text-amber-100/90">
          <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>
            <b className="font-semibold text-amber-200">Demo Mode</b>
            <span className="hidden min-[420px]:inline"> — simulated payments & sample saviors. Add Supabase + Dodo keys to go live.</span>
            <span className="min-[420px]:hidden"> — simulated payments.</span>
          </span>
        </div>
      )}

      <Header
        status={status}
        soundOn={soundOn}
        onToggleSound={toggleSound}
        onRules={() => setRulesOpen(true)}
        demo={demo}
        onTest={demoTest}
      />

      {/* Announcement banner */}
      <div className="pointer-events-none fixed inset-x-0 top-[64px] z-[60] flex justify-center px-3">
        <AnimatePresence>
          {banner && (
            <motion.div
              key={banner.id}
              initial={{ y: -30, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -20, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className={`max-w-xl rounded-2xl border px-4 py-2.5 text-center font-display text-[13px] font-bold tracking-tight backdrop-blur-xl sm:text-base ${bannerTone[banner.tone]}`}
            >
              {banner.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Red sabotage flash */}
      <AnimatePresence>
        {flashId > 0 && (
          <motion.div
            key={flashId}
            className="pointer-events-none fixed inset-0 z-[70] bg-red-600 mix-blend-screen"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.38, 0] }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      <motion.main animate={shake} className="relative z-10 pb-16">
        <CountdownStage
          status={status}
          watchers={watchers}
          reactions={snap.state.reactions}
          floaters={floaters}
          shocks={shocks}
          deltas={deltas}
          finalHandle={locked ? snap.current?.handle ?? null : null}
          onRemoveFloater={(id) => setFloaters((f) => f.filter((x) => x.id !== id))}
          onRemoveShock={(id) => setShocks((s) => s.filter((x) => x.id !== id))}
          onRemoveDelta={(id) => setDeltas((d) => d.filter((x) => x.id !== id))}
          onSave={() => setSaveModal({ open: true, tier: "save" })}
          onMega={() => setSaveModal({ open: true, tier: "mega" })}
          onSabotage={() => setSabotageOpen(true)}
          onReact={onReact}
        />

        <div className="mt-10 space-y-12 sm:mt-14 sm:space-y-16">
          <SaviorSpotlight
            savior={snap.current}
            locked={locked}
            endAt={expiresMs}
            demo={demo}
            onKickOff={() => setSaveModal({ open: true, tier: "save" })}
            onVisit={onVisit}
          />
          <HallOfFame saviors={snap.hallOfFame} current={snap.current} locked={locked} endAt={expiresMs} />
          <StatsStrip state={snap.state} />
          <BattleLog events={snap.events} />
        </div>

        <footer className="mx-auto mt-16 max-w-3xl px-4 text-center text-[11px] leading-relaxed text-slate-500">
          <p className="font-display text-sm font-bold tracking-tight text-slate-300">
            60 minutes. One clock. The whole internet.
          </p>
          <p className="mt-1">
            Payments by Dodo Payments (Merchant of Record). Spotlight placements are digital and non-refundable once
            applied. Links open creator pages on YouTube, Instagram, X and TikTok only.
          </p>
          <button onClick={() => setRulesOpen(true)} className="mt-2 underline decoration-white/20 underline-offset-4 hover:text-slate-300">
            Rules
          </button>
        </footer>
      </motion.main>

      <SaveModal
        open={saveModal.open}
        initialTier={saveModal.tier}
        onClose={() => setSaveModal((m) => ({ ...m, open: false }))}
        demo={demo}
        onDemoSubmit={demoSave}
      />
      <SabotageModal open={sabotageOpen} onClose={() => setSabotageOpen(false)} demo={demo} onDemoSubmit={demoSabotage} />
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <ShareModal open={share.open} data={share.data} onClose={() => setShare((s) => ({ ...s, open: false }))} />
    </ClockContext.Provider>
  );
}
