import { createContext, useContext, useSyncExternalStore } from "react";
import type { ClockStatus } from "./types";

/**
 * A tiny external store driving every time-dependent pixel.
 * It ticks at ~20Hz but components re-render only when their selected value changes.
 */
export class ClockStore {
  expiresAt: number;
  locked: boolean;
  /** Frozen remaining time while the clock is paused; null when running. */
  paused: number | null;
  offset = 0;
  readonly initialNow: number;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(expiresAt: number, locked: boolean, serverNow: number, paused: number | null = null) {
    this.expiresAt = expiresAt;
    this.locked = locked;
    this.paused = paused;
    this.initialNow = serverNow;
  }

  now = () => Date.now() + this.offset;

  remaining = () => (this.locked ? 0 : this.paused != null ? this.paused : Math.max(0, this.expiresAt - this.now()));

  set(params: Partial<Pick<ClockStore, "expiresAt" | "locked" | "paused" | "offset">>) {
    Object.assign(this, params);
    this.emit();
  }

  emit = () => this.listeners.forEach((l) => l());

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    if (!this.timer) this.timer = setInterval(this.emit, 50);
    return () => {
      this.listeners.delete(l);
      if (!this.listeners.size && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  };
}

export const ClockContext = createContext<ClockStore | null>(null);

function useStore() {
  const s = useContext(ClockContext);
  if (!s) throw new Error("ClockContext missing");
  return s;
}

/** Subscribe to a derived primitive of (remainingMs, nowMs). */
export function useClock<T extends string | number | boolean>(select: (remainingMs: number, nowMs: number) => T): T {
  const s = useStore();
  return useSyncExternalStore(
    s.subscribe,
    () => select(s.remaining(), s.now()),
    () => select(s.locked ? 0 : s.paused != null ? s.paused : Math.max(0, s.expiresAt - s.initialNow), s.initialNow),
  );
}

export function useClockStore() {
  return useStore();
}

export function statusFor(remainingMs: number): ClockStatus {
  if (remainingMs <= 0) return "locked";
  if (remainingMs <= 60_000) return "critical";
  if (remainingMs <= 600_000) return "warning";
  return "safe";
}

/** Synced wall-clock now, at 1-second granularity. */
export function useNowSec(): number {
  return useClock((_, now) => Math.floor(now / 1000));
}

/** Same as useClock but with an explicit store (for the component that owns the provider). */
export function useClockOf<T extends string | number | boolean>(
  s: ClockStore,
  select: (remainingMs: number, nowMs: number) => T,
): T {
  return useSyncExternalStore(
    s.subscribe,
    () => select(s.remaining(), s.now()),
    () => select(s.locked ? 0 : s.paused != null ? s.paused : Math.max(0, s.expiresAt - s.initialNow), s.initialNow),
  );
}
