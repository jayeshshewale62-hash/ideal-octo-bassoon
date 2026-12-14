import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { FlaskConical } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { sound } from "@/lib/audio";
import { ClockContext, ClockStore, statusFor, useClockOf } from "@/lib/clock-store";
import { formatMMSS } from "@/lib/format";
import {
  CLOCK_DURATION_MS,
  PANIC_FLOOR_MS,
  PRICES_CENTS,
  REACTIONS,
  SABOTAGE_MS,
  type BattleEvent,
  type Reaction,
  type Savior,
  type Snapshot,
} from "@/lib/types";
import type { SabotageInput, SaveInput } from "@/lib/validate";
import Ambient from "./Ambient";
import BattleLog from "./BattleLog";
import CountdownStage, { type Delta, type Floater, type Shock } from "./CountdownStage";
import HallOfFame from "./HallOfFame";
import Header from "./Header";
import SaviorSpotlight from "./SaviorSpotlight";
import NotifyForm from "./NotifyForm";
import type { ReportTarget } from "./ReportModal";
import type { ShareData } from "./ShareModal";
import SeasonsArchive from "./SeasonsArchive";
import { track, trackEcommerce } from "@/lib/track";
import StatsStrip from "./StatsStrip";

type Banner = { id: number; text: string; tone: "emerald" | "gold" | "crimson" | "mono" };
type Counts = Record<string, number>;

let uid = 1;
const nextId = () => uid++;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const sum = (c: Counts) => REACTIONS.reduce((n, e) => n + (c[e] ?? 0), 0);

const POLL_MS = 3000;
const POLL_FAST_MS = 1500;
const FLUSH_MS = 5000;

// The purchase and share windows aren't needed for the first paint: they load in their own
// chunks, fetched once the page is idle (or on first use, whichever comes first).
const loadSaveModal = () => import("./SaveModal");
const loadSabotageModal = () => import("./SabotageModal");
const loadShareModal = () => import("./ShareModal");
const SaveModal = lazy(loadSaveModal);
const SabotageModal = lazy(loadSabotageModal);
const ShareModal = lazy(loadShareModal);
const ReportModal = lazy(() => import("./ReportModal"));

/** Clock reading to hold still: the pause value, or a full 60:00 while a season waits for its first save. */
function frozenMs(st: Snapshot["siteState"]): number | null {
  if (st.paused_remaining_ms != null) return st.paused_remaining_ms;
  return st.awaiting_first_save && !st.is_locked ? CLOCK_DURATION_MS : null;
}

export default function Experience({
  initial,
  appUrl,
  children,
}: {
  initial: Snapshot;
  appUrl: string;
  /** Static server-rendered HTML (FAQ) placed inside <main>. */
  children?: ReactNode;
}) {
  const demo = initial.demo;
  const [store] = useState(
    () =>
      new ClockStore(
        initial.siteState.expires_at_ms,
        initial.siteState.is_locked,
        initial.serverNowMs,
        frozenMs(initial.siteState),
      ),
  );
  const [snap, setSnap] = useState<Snapshot>(initial);
  const status = useClockOf(store, (r) => statusFor(r));
  const locked = status === "locked";
  const paused = !locked && snap.siteState.paused_remaining_ms != null;
  const awaiting = !locked && !paused && snap.siteState.awaiting_first_save;

  const [soundOn, setSoundOn] = useState(false);
  const [activity, setActivity] = useState(demo ? 42 : 0);
  const [saveModal, setSaveModal] = useState<{ open: boolean; tier: "save" | "mega" }>({ open: false, tier: "save" });
  const [sabotageOpen, setSabotageOpen] = useState(false);
  const [share, setShare] = useState<{ open: boolean; data: ShareData | null }>({ open: false, data: null });
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  /** Mount the lazy windows once they've been prefetched or first opened (never during SSR/hydration). */
  const [modalsReady, setModalsReady] = useState(false);
  const wantModals = modalsReady || saveModal.open || sabotageOpen || share.open;

  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [shocks, setShocks] = useState<Shock[]>([]);
  const [deltas, setDeltas] = useState<Delta[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [flashId, setFlashId] = useState(0);
  const shake = useAnimationControls();

  const seenEvents = useRef(new Set(initial.recentEvents.map((e) => e.id)));
  /** Own taps not yet sent to /api/react. */
  const pending = useRef<Counts>({});
  /** Own taps sent but not yet reflected in a polled snapshot. */
  const unobserved = useRef<Counts>({});
  /** Last server-side reaction totals. */
  const serverReactions = useRef<Counts>({ ...initial.siteState.reactions });
  /** (time, total server reactions) samples for the reactions/min indicator. */
  const activitySamples = useRef<{ t: number; total: number }[]>([]);
  /** Lower-bound offset samples (serverNow − receive time); max of the window ≈ true offset. */
  const offsetSamples = useRef<number[]>([]);

  // ── Keep the clock store in sync with authoritative state ──────────
  useEffect(() => {
    store.set({
      expiresAt: snap.siteState.expires_at_ms,
      locked: snap.siteState.is_locked,
      paused: frozenMs(snap.siteState),
    });
  }, [store, snap.siteState]);

  // ── Prefetch the purchase/share windows when the browser is idle ───
  useEffect(() => {
    const go = () => {
      void Promise.all([loadSaveModal(), loadSabotageModal(), loadShareModal()]).then(() => setModalsReady(true));
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(go, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(go, 2500);
    return () => clearTimeout(t);
  }, []);

  // ── Initial offset from navigation timing (exact HTML arrival) ─────
  useEffect(() => {
    const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    const arrival = nav ? performance.timeOrigin + nav.responseStart : Date.now();
    const o = initial.serverNowMs - arrival;
    offsetSamples.current = [o];
    store.set({ offset: o });
  }, [store, initial.serverNowMs]);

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

  /** Turns a battle event into choreography on this screen. */
  const playEvent = useCallback(
    (ev: BattleEvent) => {
      const left = formatMMSS(ev.remaining_sec_snapshot);
      if (ev.event_type === "sabotage") {
        void shake.start({ x: [0, -12, 11, -9, 8, -5, 3, 0], y: [0, 4, -3, 3, -2, 1, 0, 0], transition: { duration: 0.35 } });
        setFlashId(nextId());
        const ms = ev.remaining_sec_snapshot * 1000;
        const cut = ms <= PANIC_FLOOR_MS ? 0 : Math.min(SABOTAGE_MS, ms - PANIC_FLOOR_MS);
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

  // ── Countdown ticks (≤15s, higher pitch ≤5s) ───────────────────────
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

  // ── The death moment ───────────────────────────────────────────────
  const prevStatus = useRef(status);
  useEffect(() => {
    if (prevStatus.current !== "locked" && status === "locked") {
      sound.thud();
      const h = snap.currentSavior?.handle;
      const n = snap.siteState.season;
      showBanner(h ? `🔒 SEASON ${n} IS OVER. @${h} IS THE FINAL SAVIOR.` : `🔒 SEASON ${n} IS OVER.`, "mono");
      void import("canvas-confetti").then(({ default: c }) =>
        c({ particleCount: 140, spread: 120, origin: { y: 0.3 }, colors: ["#FBBF24", "#e2e8f0", "#94a3b8"] }),
      );
    }
    prevStatus.current = status;
  }, [status, showBanner, snap.currentSavior?.handle, snap.siteState.season]);

  // ── A new season opens ─────────────────────────────────────────────
  const prevSeason = useRef(initial.siteState.season);
  useEffect(() => {
    const n = snap.siteState.season;
    if (n > prevSeason.current) {
      showBanner(`🏁 SEASON ${n} IS OPEN. THE FIRST SAVE STARTS THE CLOCK.`, "emerald");
      seenEvents.current.clear();
    }
    prevSeason.current = n;
  }, [snap.siteState.season, showBanner]);

  // ── LIVE: poll /api/state (3s, 1.5s when ≤ 20s) — no WebSockets needed ──
  const ingest = useCallback(
    (next: Snapshot, t1: number) => {
      // Server offset: serverNowMs − receive time is a lower bound (edge cache can only make it older),
      // so the max over a sliding window converges on the true offset.
      const samples = offsetSamples.current;
      samples.push(next.serverNowMs - t1);
      if (samples.length > 12) samples.shift();
      const best = Math.max(...samples);
      if (Math.abs(best - store.offset) > 25) store.set({ offset: best });

      // New battle events → choreography (oldest first, only fresh ones).
      const fresh = next.recentEvents.filter((e) => !seenEvents.current.has(e.id)).reverse();
      fresh.forEach((e) => {
        seenEvents.current.add(e.id);
        if (next.serverNowMs - e.created_at_ms < 120_000) playEventRef.current(e);
      });

      // Crowd reactions from everyone else → floating emojis.
      const server = next.siteState.reactions;
      let delay = 0;
      REACTIONS.forEach((e) => {
        const delta = Math.max(0, (server[e] ?? 0) - (serverReactions.current[e] ?? 0));
        const own = unobserved.current[e] ?? 0;
        const remote = Math.max(0, delta - own);
        unobserved.current[e] = Math.max(0, own - delta);
        for (let i = 0; i < Math.min(remote, 8); i++) {
          setTimeout(() => spawn(e), delay);
          delay += rand(80, 260);
        }
      });
      serverReactions.current = { ...server };

      // reactions/min from server totals over the last 60s.
      const total = sum(server);
      const now = Date.now();
      const act = activitySamples.current;
      act.push({ t: now, total });
      while (act.length > 2 && now - act[0].t > 60_000) act.shift();
      const span = (now - act[0].t) / 60_000;
      setActivity(span > 0.05 ? Math.round((total - act[0].total) / Math.max(span, 0.25)) : 0);

      // Display = server + own taps the server hasn't counted yet.
      const display: Counts = {};
      REACTIONS.forEach((e) => {
        display[e] = (server[e] ?? 0) + (pending.current[e] ?? 0) + (unobserved.current[e] ?? 0);
      });
      setSnap({ ...next, siteState: { ...next.siteState, reactions: display } });
    },
    [store, spawn],
  );

  const pollNow = useRef<() => void>(() => {});
  useEffect(() => {
    if (demo) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      if (document.visibilityState === "visible") {
        try {
          const res = await fetch("/api/state");
          const t1 = Date.now();
          if (res.ok) {
            const next = (await res.json()) as Snapshot;
            if (next?.siteState && !stopped) ingest(next, t1);
          }
        } catch {}
      }
      const fast = store.remaining() > 0 && store.remaining() <= 20_000;
      timer = setTimeout(tick, fast ? POLL_FAST_MS : POLL_MS);
    };
    pollNow.current = () => {
      if (timer) clearTimeout(timer);
      void tick();
    };
    timer = setTimeout(tick, 600);
    const onVis = () => document.visibilityState === "visible" && pollNow.current();
    document.addEventListener("visibilitychange", onVis);

    // Batched reaction persistence.
    const flush = () => {
      const counts = pending.current;
      if (!Object.keys(counts).length) return;
      pending.current = {};
      REACTIONS.forEach((e) => {
        if (counts[e]) unobserved.current[e] = (unobserved.current[e] ?? 0) + counts[e];
      });
      void fetch("/api/react", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ counts }),
        keepalive: true,
      }).catch(() => {});
    };
    const flushTimer = setInterval(flush, FLUSH_MS);
    window.addEventListener("pagehide", flush);

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      clearInterval(flushTimer);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
    };
  }, [demo, ingest, store]);

  // ── DEMO: ambient crowd + activity drift ───────────────────────────
  useEffect(() => {
    if (!demo) return;
    const a = setInterval(() => setActivity((n) => Math.max(12, Math.round(n + rand(-6, 7)))), 2500);
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      const st = statusFor(store.remaining());
      const pool = st === "critical" ? ["😱", "😱", "🙏", "💀", "🔥"] : ["🔥", "🔥", "😱", "🙏", "💀"];
      if (st !== "locked") spawn(pool[Math.floor(Math.random() * pool.length)]);
      t = setTimeout(loop, st === "critical" ? rand(250, 700) : rand(900, 2200));
    };
    t = setTimeout(loop, 1200);
    return () => {
      clearInterval(a);
      clearTimeout(t);
    };
  }, [demo, store, spawn]);

  // ── Return from checkout (/?saved=1) → viral share card ───────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const saved = params.get("saved") === "1";
    const sabotaged = params.get("sabotaged") === "1";
    if (!saved && !sabotaged) return;
    const handle = (params.get("h") || "you").replace(/[^A-Za-z0-9_.]/g, "").slice(0, 30) || "you";
    const kind: ShareData["kind"] = sabotaged ? "sabotage" : params.get("k") === "mega" ? "mega" : "save";
    const rawRef = params.get("r") || "";
    const ref = /^[0-9a-f]{32}$/.test(rawRef) ? rawRef : undefined;
    window.history.replaceState(null, "", window.location.pathname);
    setShare({ open: true, data: { kind, handle, remainingSec: null, pending: !demo } });
    if (demo) return;

    let tries = 0;
    let cancelled = false;
    const types = kind === "sabotage" ? ["sabotage"] : kind === "mega" ? ["mega_save"] : ["save"];
    const look = async () => {
      if (cancelled) return;
      tries++;
      // Paid after the clock died? The webhook refunds it automatically; tell the buyer.
      if (ref) {
        try {
          const pr = await fetch(`/api/payment-status?r=${ref}`, { cache: "no-store" });
          const pj = (await pr.json()) as { refund?: ShareData["refund"] };
          if (pj.refund) {
            setShare((sh) => (sh.data ? { ...sh, data: { ...sh.data, pending: false, refund: pj.refund } } : sh));
            trackEcommerce("refund", kind, ref);
            return;
          }
        } catch {}
      }
      try {
        const res = await fetch(`/api/state?fresh=${Date.now()}`, { cache: "no-store" });
        const s = (await res.json()) as Snapshot;
        const ev = s.recentEvents?.find(
          (e) =>
            e.actor_handle.toLowerCase() === handle.toLowerCase() &&
            types.includes(e.event_type) &&
            s.serverNowMs - e.created_at_ms < 15 * 60_000,
        );
        if (ev) {
          const saviorId =
            kind !== "sabotage" && s.currentSavior?.handle.toLowerCase() === handle.toLowerCase() ? s.currentSavior.id : null;
          setShare((sh) =>
            sh.data ? { ...sh, data: { ...sh.data, remainingSec: ev.remaining_sec_snapshot, pending: false, saviorId } } : sh,
          );
          pollNow.current();
          trackEcommerce("purchase", kind, ref);
          return;
        }
      } catch {}
      if (tries < 15) setTimeout(look, 2000);
      else {
        track("checkout_return_unconfirmed", { tier: kind });
        setShare((sh) => (sh.data ? { ...sh, data: { ...sh.data, pending: false } } : sh));
      }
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
        siteState: { ...s.siteState, reactions: { ...s.siteState.reactions, [e]: (s.siteState.reactions[e] ?? 0) + 1 } },
      }));
      if (!demo) pending.current[e] = Math.min(25, (pending.current[e] ?? 0) + 1);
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
        video_ref: input.videoRef,
        message: input.message,
        is_mega: mega,
        paid_cents: PRICES_CENTS[input.kind],
        saved_with_sec: remainingSec,
        claimed_at_ms: now,
        dethroned_at_ms: null,
        held_seconds: 0,
        clicks: 0,
        is_pioneer: true,
        referred_visits: 0,
        referred_saves: 0,
        season: 1,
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
        created_at_ms: now,
      };
      setSnap((s) => {
        let top = s.longestSurvivors;
        if (s.currentSavior) {
          const held = Math.floor((now - s.currentSavior.claimed_at_ms) / 1000);
          top = [...top, { ...s.currentSavior, dethroned_at_ms: now, held_seconds: held }]
            .sort((a, b) => b.held_seconds - a.held_seconds)
            .slice(0, 3);
        }
        const closer = s.siteState.closest_save_sec == null || remainingSec < s.siteState.closest_save_sec;
        return {
          ...s,
          currentSavior: savior,
          longestSurvivors: top,
          recentEvents: [ev, ...s.recentEvents].slice(0, 25),
          siteState: {
            ...s.siteState,
            expires_at_ms: now + CLOCK_DURATION_MS,
            current_savior_id: savior.id,
            total_saves: s.siteState.total_saves + 1,
            total_pool_cents: s.siteState.total_pool_cents + PRICES_CENTS[input.kind],
            closest_save_sec: closer ? remainingSec : s.siteState.closest_save_sec,
            closest_save_handle: closer ? input.handle : s.siteState.closest_save_handle,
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
        created_at_ms: now,
      };
      setSnap((s) => {
        const exp = s.siteState.expires_at_ms;
        const nextExp = remainingMs > PANIC_FLOOR_MS ? Math.max(exp - SABOTAGE_MS, now + PANIC_FLOOR_MS) : exp;
        return {
          ...s,
          recentEvents: [ev, ...s.recentEvents].slice(0, 25),
          siteState: {
            ...s.siteState,
            expires_at_ms: nextExp,
            total_sabotages: s.siteState.total_sabotages + 1,
            total_pool_cents: s.siteState.total_pool_cents + PRICES_CENTS.sabotage,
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
    setSnap((s) => ({ ...s, siteState: { ...s.siteState, is_locked: false, expires_at_ms: now + 12_000 } }));
  }, [store]);

  const onVisit = useCallback(() => {
    if (!demo) return;
    setSnap((s) =>
      s.currentSavior
        ? {
            ...s,
            currentSavior: { ...s.currentSavior, clicks: s.currentSavior.clicks + 1 },
            siteState: { ...s.siteState, total_clicks: s.siteState.total_clicks + 1 },
          }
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

  const expiresMs = snap.siteState.expires_at_ms;

  return (
    <ClockContext.Provider value={store}>
      <Ambient status={status} />

      {demo && (
        <div className="relative z-50 flex items-center justify-center gap-2 border-b border-amber-300/20 bg-amber-400/[0.08] px-3 py-1.5 text-center text-[11px] text-amber-100/90">
          <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>
            <b className="font-semibold text-amber-200">Demo Mode</b>
            <span className="hidden min-[420px]:inline"> — simulated payments & sample saviors. Bind D1 + add Dodo keys to go live.</span>
            <span className="min-[420px]:hidden"> — simulated payments.</span>
          </span>
        </div>
      )}

      <Header status={status} paused={paused} soundOn={soundOn} onToggleSound={toggleSound} demo={demo} onTest={demoTest} />

      {/* Announcement banner */}
      <div className="pointer-events-none fixed inset-x-0 top-[64px] z-[60] flex justify-center px-3" aria-live="polite">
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

      <motion.main id="main" animate={shake} className="relative z-10">
        <CountdownStage
          status={status}
          paused={paused}
          pausedExtra={<NotifyForm appUrl={appUrl} count={snap.waitlistCount ?? null} goal={snap.waitlistGoal || 100} />}
          activityPerMin={activity}
          reactions={snap.siteState.reactions}
          floaters={floaters}
          shocks={shocks}
          deltas={deltas}
          finalHandle={locked ? snap.currentSavior?.handle ?? null : null}
          season={snap.siteState.season}
          awaiting={awaiting}
          nextSeasonAt={locked ? snap.siteState.next_season_at_ms : null}
          onRemoveFloater={(id) => setFloaters((f) => f.filter((x) => x.id !== id))}
          onRemoveShock={(id) => setShocks((s) => s.filter((x) => x.id !== id))}
          onRemoveDelta={(id) => setDeltas((d) => d.filter((x) => x.id !== id))}
          onSave={() => setSaveModal({ open: true, tier: "save" })}
          onMega={() => setSaveModal({ open: true, tier: "mega" })}
          onSabotage={() => setSabotageOpen(true)}
          onReact={onReact}
          appUrl={appUrl}
          totalSaves={snap.siteState.total_saves}
          totalSabotages={snap.siteState.total_sabotages}
        />

        {/* Zone 2: the spotlight · Zone 3: the rivalry (podium beside the battle log on desktop) · Zone 4: the
            season's numbers. The server-rendered How it works / pricing / FAQ (children) follow as zone 5. */}
        <div className="mt-8 space-y-12 sm:mt-12 sm:space-y-14">
          <SaviorSpotlight
            savior={snap.currentSavior}
            locked={locked}
            endAt={expiresMs}
            demo={demo}
            recordSec={snap.longestSurvivors[0]?.held_seconds ?? 0}
            onKickOff={() => setSaveModal({ open: true, tier: "save" })}
            onVisit={onVisit}
            onReport={(s) => setReportTarget({ type: "savior", id: s.id, label: `@${s.handle}'s spotlight` })}
          />
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-8 lg:px-6">
            <HallOfFame saviors={snap.longestSurvivors} className="mx-auto w-full max-w-3xl px-3 sm:px-6 lg:col-span-5 lg:max-w-none lg:px-0" />
            <BattleLog
              events={snap.recentEvents}
              className="mx-auto w-full max-w-3xl px-3 sm:px-6 lg:col-span-7 lg:max-w-none lg:px-0"
              onReport={demo ? undefined : (e) => setReportTarget({ type: "event", id: e.id, label: `@${e.actor_handle}'s battle log entry` })}
            />
          </div>
          <StatsStrip state={snap.siteState} />
          <SeasonsArchive seasons={snap.pastSeasons ?? []} />
        </div>
        {children}
      </motion.main>

      {reportTarget && (
        <Suspense fallback={null}>
          <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
        </Suspense>
      )}
      {wantModals && (
        <Suspense fallback={null}>
          <SaveModal
            open={saveModal.open}
            initialTier={saveModal.tier}
            onClose={() => setSaveModal((m) => ({ ...m, open: false }))}
            demo={demo}
            onDemoSubmit={demoSave}
          />
          <SabotageModal open={sabotageOpen} onClose={() => setSabotageOpen(false)} demo={demo} onDemoSubmit={demoSabotage} />
          <ShareModal
            open={share.open}
            data={share.data}
            appUrl={appUrl}
            onClose={() => setShare((s) => ({ ...s, open: false }))}
          />
        </Suspense>
      )}
    </ClockContext.Provider>
  );
}
