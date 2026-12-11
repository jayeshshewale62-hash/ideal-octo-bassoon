import { Crown, Loader2, Lock, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Platform, Savior } from "@/lib/types";
import { LIMITS, validateCheckout, type SaveInput } from "@/lib/validate";
import { parseVideoUrl, toRef, VIDEO_LABEL, videoUrlHint } from "@/lib/video";
import Modal from "./Modal";
import PolicyAgree from "./PolicyAgree";
import { enablePush, pushPublicKey, pushSupport, readStored } from "@/lib/push-client";
import { PLATFORM_META } from "./platform";
import PlatformPicker from "./PlatformPicker";
import { SaviorCard } from "./SaviorSpotlight";
import { checkoutErrorReason, track, trackEcommerce } from "@/lib/track";
import { openPayment, prefetchPay, type PayMode } from "@/lib/pay";
import { currentVia } from "@/lib/referral";

export default function SaveModal({
  open,
  onClose,
  initialTier,
  demo,
  onDemoSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initialTier: "save" | "mega";
  demo: boolean;
  onDemoSubmit: (input: SaveInput) => void;
}) {
  const [tier, setTier] = useState<"save" | "mega">(initialTier);
  const [platform, setPlatform] = useState<Platform>("youtube");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [message, setMessage] = useState("");
  const [agree, setAgree] = useState(false);
  // "Tell me if someone takes my spot": shown only where web push works and the server has it on.
  const [pushKey, setPushKey] = useState<string | null>(null);
  const [notifyMe, setNotifyMe] = useState(false);
  const [profileUrl, setProfileUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setTier(initialTier);
      setError(null);
      setBusy(false);
      if (!demo) {
        trackEcommerce("view_item", initialTier);
        prefetchPay();
      }
    }
  }, [open, initialTier, demo]);

  useEffect(() => {
    if (!open || pushSupport() !== "ok") return;
    pushPublicKey().then((k) => {
      setPushKey(k);
      if (k && readStored() && Notification.permission === "granted") setNotifyMe(true);
    });
  }, [open]);

  const video = useMemo(() => parseVideoUrl(videoUrl), [videoUrl]);

  const preview: Savior = {
    id: "preview",
    name: name.trim(),
    handle: handle.replace(/^@+/, "").trim(),
    platform,
    profile_url: profileUrl,
    video_ref: video ? toRef(video) : null,
    message: message.trim(),
    is_mega: tier === "mega",
    paid_cents: tier === "mega" ? 1000 : 200,
    saved_with_sec: 0,
    claimed_at_ms: 0,
    dethroned_at_ms: null,
    held_seconds: 0,
    clicks: 0,
    is_pioneer: false,
    referred_visits: 0,
    referred_saves: 0,
    season: 1,
  };

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    const parsed = validateCheckout({ kind: tier, name, handle, platform, message, profileUrl, videoUrl });
    if (!parsed.ok) {
      setError({ msg: parsed.error, field: parsed.field });
      return;
    }
    if (!agree) {
      setError({ msg: "Please tick the box to agree to the Listing Moderation Policy.", field: "agreePolicy" });
      return;
    }
    setError(null);
    if (demo) {
      onDemoSubmit(parsed.data as SaveInput);
      return;
    }
    setBusy(true);
    track("checkout_submit", { tier });
    // Never blocks checkout: if the prompt is refused, the save goes ahead without alerts.
    let pushId: string | undefined;
    if (notifyMe && pushKey) pushId = await enablePush(pushKey, false).catch(() => undefined);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: tier, name, handle, platform, message, profileUrl, videoUrl, agreePolicy: agree, pushId, via: currentVia() ?? undefined }),
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; mode?: PayMode; error?: string; field?: string };
      if (!res.ok || !json.url) {
        track("checkout_error", { tier, reason: checkoutErrorReason(res.status), http_status: res.status });
        setError({ msg: json.error || `Checkout failed (HTTP ${res.status}). Try again.`, field: json.field });
        setBusy(false);
        return;
      }
      trackEcommerce("begin_checkout", tier);
      await openPayment(json.url, json.mode, { tier, onClosed: () => setBusy(false) });
    } catch (err) {
      track("checkout_error", { tier, reason: "network" });
      setError({ msg: err instanceof Error ? err.message : "Checkout failed." });
      setBusy(false);
    }
  }

  const fieldErr = (f: string) => (error?.field === f ? "border-red-400/70 focus:border-red-400" : "");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tier === "mega" ? "Claim the gold crown" : "Reset the clock"}
      eyebrow={tier === "mega" ? "👑 Mega Savior · $10" : "🛡️ Standard Save · $2"}
      accent={tier === "mega" ? "gold" : "emerald"}
      wide
    >
      <div className="grid gap-6 md:grid-cols-[1.1fr_1fr]">
        <form onSubmit={submit} className="space-y-4">
          {/* Tier toggle */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/30 p-1.5">
            {(["save", "mega"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTier(t)}
                className={`rounded-xl px-3 py-2.5 text-left transition ${
                  tier === t
                    ? t === "mega"
                      ? "bg-amber-400/15 ring-1 ring-amber-300/60"
                      : "bg-emerald-500/15 ring-1 ring-emerald-400/60"
                    : "hover:bg-white/5"
                }`}
              >
                <div className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
                  {t === "mega" ? <Crown className="h-4 w-4 text-amber-300" /> : <RotateCcw className="h-4 w-4 text-emerald-300" />}
                  {t === "mega" ? "Mega Savior" : "Standard"}
                  <span className="ml-auto font-mono text-sm">{t === "mega" ? "$10" : "$2"}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {t === "mega" ? "Reset + gold crown + shimmer frame" : "Reset to 60:00 + spotlight"}
                </div>
              </button>
            ))}
          </div>

          <div>
            <span className="label">Platform</span>
            <PlatformPicker value={platform} onChange={setPlatform} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Name</span>
              <input
                className={`field ${fieldErr("name")}`}
                value={name}
                maxLength={LIMITS.name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nova Reyes"
                autoComplete="name"
              />
            </label>
            <label className="block">
              <span className="label">@handle</span>
              <input
                className={`field ${fieldErr("handle")}`}
                value={handle}
                maxLength={LIMITS.handle + 1}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@novaplays"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
          </div>

          <label className="block">
            <span className="label flex justify-between">
              <span>1-line message</span>
              <span className="font-mono normal-case tracking-normal text-slate-500">
                {message.length}/{LIMITS.message}
              </span>
            </span>
            <input
              className={`field ${fieldErr("message")}`}
              value={message}
              maxLength={LIMITS.message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Say something to the whole internet"
            />
          </label>

          <label className="block">
            <span className="label">Profile URL</span>
            <input
              className={`field ${fieldErr("profileUrl")}`}
              value={profileUrl}
              onChange={(e) => setProfileUrl(e.target.value)}
              placeholder={PLATFORM_META[platform].placeholder}
              inputMode="url"
              autoCapitalize="off"
              spellCheck={false}
            />
          </label>

          <label className="block">
            <span className="label">Video link · optional</span>
            <input
              className={`field ${fieldErr("videoUrl")}`}
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="YouTube, Twitch, TikTok, Instagram or X video link"
              inputMode="url"
              autoCapitalize="off"
              spellCheck={false}
            />
            {videoUrl.trim() ? (
              <span className={`mt-1 block text-[11px] ${video ? "text-emerald-400" : "text-amber-400"}`}>
                {video
                  ? `✓ Embeds ${VIDEO_LABEL[video.kind]}`
                  : videoUrlHint(videoUrl) ?? "Paste a link to one video, Short, reel, post, clip or Twitch channel"}
              </span>
            ) : (
              <span className="mt-1 block text-[11px] text-slate-500">Plays right under your card: a Short, TikTok, Reel, X post or Twitch clip.</span>
            )}
          </label>

          {pushKey && !demo && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[13px] text-slate-300">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 accent-amber-400"
                checked={notifyMe}
                onChange={(e) => setNotifyMe(e.target.checked)}
              />
              <span>
                🔔 <span className="font-semibold text-white">Notify me</span> if someone takes my spot or sabotages my clock
              </span>
            </label>
          )}

          <PolicyAgree checked={agree} onChange={setAgree} invalid={error?.field === "agreePolicy"} />

          {error && (
            <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error.msg}</p>
          )}

          <button
            type="submit"
            disabled={busy}
            className={`arcade ${tier === "mega" ? "arcade-gold" : "arcade-emerald"} h-14 w-full text-lg`}
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : tier === "mega" ? <Crown className="h-5 w-5" /> : <RotateCcw className="h-5 w-5" />}
            {busy ? "Opening checkout…" : demo ? `Simulate ${tier === "mega" ? "$10" : "$2"} save` : `Pay ${tier === "mega" ? "$10" : "$2"} & save`}
          </button>
          <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
            <Lock className="h-3 w-3" />
            {demo
              ? "Demo mode — no real payment is taken."
              : "Secure checkout by Dodo Payments · cards, Apple Pay, Google Pay · tax handled"}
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

        <div>
          <span className="label">Live preview</span>
          <div className="pointer-events-none md:sticky md:top-0">
            <SaviorCard savior={preview} preview />
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Your card owns the homepage until someone else saves. If the clock hits zero while you hold it, you become
            this season&apos;s Final Savior, kept in the record forever.
          </p>
        </div>
      </div>
    </Modal>
  );
}
