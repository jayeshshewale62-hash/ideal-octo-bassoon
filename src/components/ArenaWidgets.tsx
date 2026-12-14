import { AnimatePresence, motion } from "framer-motion";
import { Check, Share2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useClock } from "@/lib/clock-store";
import { formatMMSS } from "@/lib/format";
import { copyText, nativeShare } from "@/lib/share";
import { CLOCK_DURATION_MS, PANIC_FLOOR_MS, SABOTAGE_MS } from "@/lib/types";

export type PreviewKind = "save" | "sabotage";

/** What a sabotage would take off right now (the panic floor caps it). */
export function sabotageCutMs(remainingMs: number): number {
  return remainingMs <= PANIC_FLOOR_MS ? 0 : Math.min(SABOTAGE_MS, remainingMs - PANIC_FLOOR_MS);
}

/**
 * The pill next to the clock while a buy button is hovered or keyboard-focused: what that button
 * would do to the clock this second ("+42:15 → 60:00" or "-05:00").
 */
export function TimePreview({ kind }: { kind: PreviewKind | null }) {
  // Whole seconds: re-renders once a second, not every frame.
  const remSec = useClock((r) => Math.ceil(r / 1000));
  let text = "";
  if (kind === "save") {
    const add = Math.max(0, CLOCK_DURATION_MS / 1000 - remSec);
    text = add > 0 ? `+${formatMMSS(add)} → 60:00` : "→ 60:00";
  } else if (kind === "sabotage") {
    const cut = sabotageCutMs(remSec * 1000) / 1000;
    text = cut > 0 ? `-${formatMMSS(cut)}` : "FLOOR HELD";
  }
  return (
    <AnimatePresence>
      {kind && (
        <motion.div
          key={kind}
          initial={{ opacity: 0, y: 6, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 520, damping: 30 }}
          className={`whitespace-nowrap rounded-xl border px-2.5 py-1 font-mono text-base font-extrabold tabular-nums backdrop-blur sm:px-3 sm:text-2xl ${
            kind === "save"
              ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200 shadow-[0_0_28px_rgba(16,185,129,.55)]"
              : "border-red-400/60 bg-red-500/20 text-red-200 shadow-[0_0_28px_rgba(239,68,68,.6)]"
          }`}
          aria-hidden="true"
        >
          {text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Handlers that show a preview on mouse hover or keyboard focus (not on touch taps). */
export function previewHandlers(kind: PreviewKind, set: (k: PreviewKind | null) => void, enabled: boolean) {
  return {
    onPointerEnter: (e: React.PointerEvent) => enabled && e.pointerType === "mouse" && set(kind),
    onPointerLeave: () => set(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => enabled && e.currentTarget.matches(":focus-visible") && set(kind),
    onBlur: () => set(null),
  };
}

/** "Saviors vs. Saboteurs": share of saves vs. sabotages, 50/50 until either happens. */
export function TugOfWar({ saves, sabotages }: { saves: number; sabotages: number }) {
  const total = saves + sabotages;
  const savePct = total > 0 ? Math.round((saves / total) * 100) : 50;
  const sabPct = 100 - savePct;
  const spring = { type: "spring", stiffness: 140, damping: 22 } as const;
  return (
    <div className="w-full max-w-md" role="img" aria-label={`Saviors ${savePct}%, saboteurs ${sabPct}% (${saves} saves, ${sabotages} sabotages)`}>
      <div className="flex items-center justify-between font-mono text-[10px] font-extrabold tracking-[0.14em] tabular-nums sm:text-[11px]">
        <span className="text-emerald-300 drop-shadow-[0_0_8px_rgba(16,185,129,.6)]">🛡️ {savePct}% SAVIORS</span>
        <span className="text-[9px] font-semibold tracking-[0.2em] text-slate-500">VS</span>
        <span className="text-red-300 drop-shadow-[0_0_8px_rgba(239,68,68,.6)]">💀 {sabPct}% SABOTEURS</span>
      </div>
      <div className="relative mt-1.5 flex h-2 overflow-hidden rounded-full border border-white/10 bg-black/40">
        <motion.div
          className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 shadow-[0_0_12px_rgba(16,185,129,.7)]"
          initial={false}
          animate={{ width: `${savePct}%` }}
          transition={spring}
        />
        <div className="h-full flex-1 bg-gradient-to-r from-red-500 to-red-700 shadow-[0_0_12px_rgba(239,68,68,.7)]" />
        <motion.span
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_2px_rgba(255,255,255,.7)]"
          initial={false}
          animate={{ left: `${savePct}%` }}
          transition={spring}
        />
      </div>
    </div>
  );
}

/**
 * "Share Live Clock": the native share sheet on phones, otherwise copies the post to the clipboard
 * and confirms with a toast. `getText` is read at click time, so the post has the clock's current time.
 */
export function ShareLiveClock({
  getText,
  url,
  onShared,
}: {
  getText: () => string;
  url: string;
  onShared: (method: "native" | "copy") => void;
}) {
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const onClick = useCallback(async () => {
    // No await before navigator.share: Safari only allows it straight from the click.
    const text = getText();
    if (await nativeShare({ title: "Don't let it die", text, url })) return onShared("native");
    if (await copyText(`${text} ${url}`)) {
      onShared("copy");
      show("Live clock link copied!");
    } else show("Couldn't copy: share " + url);
  }, [getText, url, onShared, show]);

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        aria-label="Share Live Clock"
        className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3.5 sm:px-4 text-sm font-semibold text-slate-200 shadow-[inset_0_1px_0_0_rgba(255,255,255,.07)] backdrop-blur transition hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-white"
      >
        <Share2 className="h-4 w-4" aria-hidden /> <span className="sm:hidden">Share</span><span className="hidden sm:inline">Share Live Clock</span>
      </button>
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[80] flex justify-center px-3" role="status" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast}
              initial={{ y: 16, opacity: 0, scale: 0.96 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 10, opacity: 0 }}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-[#0b0f19]/95 px-4 py-2.5 text-sm font-semibold text-emerald-100 shadow-[0_0_30px_-6px_rgba(16,185,129,.7)] backdrop-blur"
            >
              <Check className="h-4 w-4 text-emerald-300" /> {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
