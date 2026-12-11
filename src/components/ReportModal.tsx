import { Check, Flag, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import Modal from "./Modal";

export interface ReportTarget {
  type: "savior" | "event";
  id: string;
  label: string;
}

const REASONS = [
  ["spam", "Spam / Scam"],
  ["nsfw", "NSFW / Adult"],
  ["hate", "Hate / Harassment"],
  ["link", "Broken / Prohibited link"],
] as const;

export default function ReportModal({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  const [reason, setReason] = useState<string>("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (target) {
      setReason("");
      setState("idle");
      setError("");
    }
  }, [target]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    if (!reason) return setError("Please choose a reason.");
    setError("");
    setState("sending");
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType: target.type, targetId: target.id, reason }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || `Couldn't send the report (HTTP ${res.status}).`);
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the report.");
      setState("idle");
    }
  }

  return (
    <Modal open={!!target} onClose={onClose} title="Report this listing" eyebrow="🚩 Moderation" accent="crimson">
      {state === "done" ? (
        <div className="py-2 text-center">
          <Check className="mx-auto h-8 w-8 text-emerald-300" strokeWidth={3} />
          <p className="mt-2 font-display text-lg font-bold text-white">Thanks, we got it.</p>
          <p className="mt-1 text-sm text-slate-400">Reports are reviewed within 24 hours. Severe violations are removed immediately.</p>
          <button onClick={onClose} className="mt-5 h-11 rounded-xl border border-white/15 bg-white/[0.06] px-5 text-sm font-semibold text-white hover:bg-white/[0.12]">
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-slate-300">
            Reporting <span className="font-semibold text-white">{target?.label}</span>. What's wrong with it?
          </p>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="sr-only">Reason</legend>
            {REASONS.map(([value, label]) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition ${
                  reason === value ? "border-red-400/70 bg-red-500/15 text-white" : "border-white/10 bg-black/30 text-slate-300 hover:border-white/25"
                }`}
              >
                <input type="radio" name="reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="accent-red-400" />
                {label}
              </label>
            ))}
          </fieldset>
          {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</p>}
          <button type="submit" disabled={state === "sending"} className="arcade arcade-crimson h-12 w-full text-base normal-case tracking-normal">
            {state === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}
            Send report
          </button>
          <p className="text-center text-[11px] text-slate-500">
            See the{" "}
            <a href="/moderation" target="_blank" rel="noopener" className="underline hover:text-slate-300">
              Listing Moderation Policy
            </a>
            .
          </p>
        </form>
      )}
    </Modal>
  );
}
