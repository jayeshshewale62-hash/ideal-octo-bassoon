import { useEffect, useState } from "react";

/**
 * Browser side of the sabotage cooldown. The server (D1, /api/checkout) is the source of truth;
 * this only remembers when the last known cooldown ends so the button shows the wait right away,
 * including after a refresh or in another tab.
 */
const UNTIL_KEY = "dlid:sabotage-cooldown-until";
const ID_KEY = "dlid:sid";
const CHANGED = "dlid:sabotage-cooldown";

/** A random id for this browser, sent with sabotage checkouts (the server only stores its hash). */
export function browserId(): string {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id || !/^[0-9a-f]{32}$/.test(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

export function cooldownUntil(): number {
  try {
    const n = Number(localStorage.getItem(UNTIL_KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

/** Records a cooldown of `seconds` from now (from a 429's retryAfterSeconds or a started checkout). */
export function startCooldown(seconds: number) {
  if (!(seconds > 0)) return;
  // Never shorten a longer wait we already know about; cap at a day against bad values.
  const until = Math.max(cooldownUntil(), Date.now() + Math.min(seconds, 86_400) * 1000);
  try {
    localStorage.setItem(UNTIL_KEY, String(until));
  } catch {}
  window.dispatchEvent(new Event(CHANGED));
}

export function remainingSeconds(now = Date.now()): number {
  return Math.max(0, Math.ceil((cooldownUntil() - now) / 1000));
}

/** "2m 45s", "45s". */
export function formatWait(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}

/** Seconds of cooldown left, ticking down once a second; 0 when the user may sabotage. */
export function useSabotageCooldown(): number {
  // 0 on the server and on the first client render, so hydration matches; then read storage.
  const [left, setLeft] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      const r = remainingSeconds();
      setLeft(r);
      if (r > 0 && !timer) {
        timer = setInterval(() => {
          const n = remainingSeconds();
          setLeft(n);
          if (n <= 0) {
            clearInterval(timer);
            timer = undefined;
          }
        }, 1000);
      }
    };
    sync();
    const onStorage = (e: StorageEvent) => e.key === UNTIL_KEY && sync();
    window.addEventListener(CHANGED, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      clearInterval(timer);
      window.removeEventListener(CHANGED, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return left;
}
