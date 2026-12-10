import { Bell, Check, Copy, Loader2, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { liveShareUrl } from "@/lib/og";

type State = "idle" | "sending" | "done";

/** "Notify me when it starts", shown under the clock while it is paused before launch. */
export default function NotifyForm({ appUrl }: { appUrl: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const started = useRef(Date.now());
  const honeypot = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem("dlid:waitlist") === "1") setState("done");
    } catch {}
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state === "sending") return;
    setError("");
    setState("sending");
    try {
      const ref = new URLSearchParams(location.search).get("ref") ?? "";
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ref, t: started.current, website: honeypot.current?.value ?? "" }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || `Something went wrong (HTTP ${res.status}).`);
      try {
        localStorage.setItem("dlid:waitlist", "1");
      } catch {}
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("idle");
    }
  }

  const shareText = "The internet gets one 60-minute clock. If it hits zero, it dies forever. It starts soon 💣";
  async function share() {
    const url = liveShareUrl(appUrl);
    if (navigator.share) {
      try {
        await navigator.share({ title: "dontletitdie.online", text: shareText, url });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  if (state === "done") {
    return (
      <div className="mx-auto mt-5 flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.07] px-4 py-4 text-center sm:mt-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
          <Check className="h-4 w-4" strokeWidth={3} /> You&apos;re on the list. We&apos;ll email you once when it starts.
        </p>
        <p className="text-[13px] text-slate-400">The more people show up, the longer it survives.</p>
        <button
          type="button"
          onClick={share}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-sm font-semibold text-white transition hover:bg-white/[0.12]"
        >
          {copied ? <Copy className="h-4 w-4 text-emerald-300" /> : <Share2 className="h-4 w-4" />}
          {copied ? "Link copied!" : "Tell your friends"}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-5 w-full max-w-md sm:mt-6" noValidate>
      <label htmlFor="notify-email" className="mb-2 block text-center text-sm font-semibold text-slate-200">
        Get one email when the clock starts
      </label>
      <div className="flex gap-2">
        <input
          id="notify-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? "notify-error" : "notify-note"}
          className="h-12 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 text-[16px] text-white placeholder:text-slate-500 focus:border-sky-400/70 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-400 px-4 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(56,189,248,.35)] transition hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {state === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" strokeWidth={2.6} />}
          Notify me
        </button>
      </div>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {error ? (
        <p id="notify-error" role="alert" className="mt-2 text-center text-[13px] text-red-300">
          {error}
        </p>
      ) : (
        <p id="notify-note" className="mt-2 text-center text-[12px] text-slate-500">
          One email, no spam. See our <a href="/privacy" className="underline hover:text-slate-300">privacy policy</a>.
        </p>
      )}
    </form>
  );
}
