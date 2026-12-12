import { Bell, BellOff, BellRing, Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { disablePush, enablePush, pushPublicKey, readPushState, type PushState } from "@/lib/push-client";

/** Fired after any change so every bell on the page shows the same state. */
export const CHANGED = "dlid:push-changed";

const IOS_HINT = "On iPhone or iPad, tap Share, then Add to Home Screen. Open the site from there to turn on alerts.";
const DENIED_HINT = "Notifications are blocked for this site. Allow them in your browser's site settings to get alerts.";

export function usePush() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let live = true;
    const refresh = () => readPushState().then((s) => live && setState(s));
    refresh();
    window.addEventListener(CHANGED, refresh);
    return () => {
      live = false;
      window.removeEventListener(CHANGED, refresh);
      clearTimeout(timer.current);
    };
  }, []);

  const flash = useCallback((msg: string) => {
    setNote(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(""), 6000);
  }, []);

  const toggle = useCallback(async () => {
    if (busy) return;
    if (state === "ios-install") return flash(IOS_HINT);
    if (state === "denied") return flash(DENIED_HINT);
    if (state !== "on" && state !== "off") return;
    setBusy(true);
    try {
      if (state === "on") {
        await disablePush();
        setState("off");
        flash("Alerts are off.");
      } else {
        // Already fetched on mount, so the permission prompt still counts as part of the click.
        const key = await pushPublicKey();
        if (!key) throw new Error("Notifications aren't available right now.");
        await enablePush(key, true);
        setState("on");
        flash("Alerts on. We'll ping you when the clock starts, drops under 5 minutes, or dies.");
      }
    } catch (err) {
      if (typeof Notification !== "undefined" && Notification.permission === "denied") setState("denied");
      flash(err instanceof Error ? err.message : "Couldn't change notifications.");
    } finally {
      setBusy(false);
      window.dispatchEvent(new Event(CHANGED));
    }
  }, [busy, state, flash]);

  return { state, busy, note, toggle };
}

/** Header bell: turns clock alerts on or off. Hidden where web push can't work. */
export function PushBell() {
  const { state, busy, note, toggle } = usePush();
  if (state === "loading" || state === "unavailable") return null;
  const on = state === "on";
  const Icon = busy ? Loader2 : on ? BellRing : state === "denied" ? BellOff : Bell;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        aria-label={on ? "Turn off clock alerts" : "Turn on clock alerts"}
        title={on ? "Alerts on" : "Get an alert when the clock is dying"}
        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition ${
          on ? "border-amber-300/50 bg-amber-400/15 text-amber-200" : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
        }`}
      >
        <Icon className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
        <span className="hidden sm:inline">{on ? "Alerts On" : "Alerts"}</span>
      </button>
      {note && (
        <p
          role="status"
          className="absolute right-0 top-10 z-50 w-64 rounded-xl border border-white/15 bg-slate-950/95 px-3 py-2 text-[12px] leading-snug text-slate-200 shadow-2xl"
        >
          {note}
        </p>
      )}
    </div>
  );
}

/** Pre-launch card button: "notify me when it starts". */
export function PushLaunchButton() {
  const { state, busy, note, toggle } = usePush();
  // Hold the button's space while support is being checked (it's there in most browsers), so
  // its arrival doesn't push the page down.
  if (state === "loading") return <div aria-hidden="true" className="h-10" />;
  if (state === "unavailable") return null;
  const on = state === "on";
  return (
    <div className="text-center">
      <button
        type="button"
        onClick={toggle}
        disabled={busy || on}
        className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-[13px] font-semibold transition ${
          on
            ? "border-amber-300/40 bg-amber-400/10 text-amber-200"
            : "border-white/15 bg-white/[0.04] text-slate-200 hover:bg-white/[0.09]"
        }`}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : on ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
        {on ? "You'll get a notification when it starts" : "Or get a browser notification when it starts"}
      </button>
      {note && !on && (
        <p role="status" className="mx-auto mt-2 max-w-sm text-[12px] text-slate-400">
          {note}
        </p>
      )}
    </div>
  );
}
