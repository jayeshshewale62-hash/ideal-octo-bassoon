import { Hourglass, Loader2, Lock, ShieldAlert, Skull } from "lucide-react";
import { useEffect, useState } from "react";
import type { Platform } from "@/lib/types";
import { checkoutErrorReason, track, trackEcommerce } from "@/lib/track";
import { openPayment, prefetchPay, type PayMode } from "@/lib/pay";
import { browserId, formatWait, startCooldown, useSabotageCooldown } from "@/lib/sabotage-cooldown";
import { LIMITS, validateCheckout, type SabotageInput } from "@/lib/validate";
import Modal from "./Modal";
import PolicyAgree from "./PolicyAgree";
import PlatformPicker from "./PlatformPicker";

export default function SabotageModal({
  open,
  onClose,
  demo,
  onDemoSubmit,
}: {
  open: boolean;
  onClose: () => void;
  demo: boolean;
  onDemoSubmit: (input: SabotageInput) => void;
}) {
  const [handle, setHandle] = useState("");
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const [message, setMessage] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wait = useSabotageCooldown();
  const cooling = !demo && wait > 0;

  useEffect(() => {
    if (open) {
      setError(null);
      setBusy(false);
      if (!demo) {
        trackEcommerce("view_item", "sabotage");
        prefetchPay();
      }
    }
  }, [open, demo]);

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    const parsed = validateCheckout({ kind: "sabotage", handle, platform, message });
    if (!parsed.ok) return setError(parsed.error);
    if (!agree) return setError("Please tick the box to agree to the Listing Moderation Policy.");
    setError(null);
    if (demo) return onDemoSubmit(parsed.data as SabotageInput);
    if (cooling) return;
    setBusy(true);
    track("checkout_submit", { tier: "sabotage" });
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "sabotage", handle, platform, message, agreePolicy: agree, clientId: browserId() }),
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; mode?: PayMode; error?: string; retryAfterSeconds?: number; cooldownSeconds?: number };
      if (res.status === 429 && typeof json.retryAfterSeconds === "number") {
        // The server says this user is still cooling down: show the wait here and on the button.
        track("checkout_error", { tier: "sabotage", reason: "cooldown", http_status: 429 });
        startCooldown(json.retryAfterSeconds);
        setBusy(false);
        return;
      }
      if (!res.ok || !json.url) {
        track("checkout_error", { tier: "sabotage", reason: checkoutErrorReason(res.status), http_status: res.status });
        setError(json.error || `Checkout failed (HTTP ${res.status}).`);
        setBusy(false);
        return;
      }
      // The cooldown starts with the checkout (the server already counts it).
      if (typeof json.cooldownSeconds === "number") startCooldown(json.cooldownSeconds);
      trackEcommerce("begin_checkout", "sabotage");
      await openPayment(json.url, json.mode, { tier: "sabotage", onClosed: () => setBusy(false) });
    } catch (err) {
      track("checkout_error", { tier: "sabotage", reason: "network" });
      setError(err instanceof Error ? err.message : "Checkout failed.");
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Sabotage the clock" eyebrow="💀 Shave 5:00 off · $1" accent="crimson">
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-red-400/30 bg-red-500/[0.08] p-3.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-300" />
          <div className="text-[13px] leading-relaxed text-slate-300">
            Instantly removes <b className="text-white">5 minutes</b> from the global clock and shakes every screen on
            earth. <b className="text-white">10-second panic floor:</b> a sabotage can never push the clock below{" "}
            <span className="font-mono text-white">00:10</span>, so saviors always get a clutch window. If 10 seconds or
            less remain, it does nothing but taunt. <b className="text-white">One sabotage per person every few minutes.</b>
          </div>
        </div>

        <div>
          <span className="label">Platform</span>
          <PlatformPicker value={platform} onChange={setPlatform} />
        </div>
        <label className="block">
          <span className="label">@handle</span>
          <input
            className="field"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@chaosgoblin"
            maxLength={LIMITS.handle + 1}
            autoCapitalize="off"
            spellCheck={false}
          />
        </label>
        <label className="block">
          <span className="label flex justify-between">
            <span>Taunt</span>
            <span className="font-mono normal-case tracking-normal text-slate-500">
              {message.length}/{LIMITS.message}
            </span>
          </span>
          <input
            className="field"
            value={message}
            maxLength={LIMITS.message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="tick tock 💀"
          />
        </label>

        <PolicyAgree checked={agree} onChange={setAgree} invalid={!!error && /Moderation Policy\.$/.test(error)} />

        {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</p>}

        {cooling && (
          <p role="status" className="flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
            <Hourglass className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Sabotage cooldown active. You can sabotage again in{" "}
              <span className="font-mono font-bold tabular-nums text-white">{formatWait(wait)}</span>. You weren't charged.
            </span>
          </p>
        )}

        <button type="submit" disabled={busy || cooling} className="arcade arcade-crimson h-14 w-full text-lg">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : cooling ? <Hourglass className="h-5 w-5" /> : <Skull className="h-5 w-5" />}
          {busy ? "Opening checkout…" : cooling ? `Cooldown ${formatWait(wait)}` : demo ? "Simulate $1 sabotage" : "Pay $1 & sabotage"}
        </button>
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <Lock className="h-3 w-3" />
          {demo ? "Demo mode — no real payment is taken." : "Secure checkout by Dodo Payments"}
        </p>
        {!demo && (
          <p className="text-center text-[11px] text-slate-500">
            By paying you agree to the{" "}
            <a href="/terms" target="_blank" className="underline hover:text-slate-300">Terms</a>,{" "}
            <a href="/refund" target="_blank" className="underline hover:text-slate-300">Refund Policy</a> and{" "}
            <a href="/moderation" target="_blank" className="underline hover:text-slate-300">Listing Moderation Policy</a>.
          </p>
        )}
      </form>
    </Modal>
  );
}
