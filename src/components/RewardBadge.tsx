import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ChevronDown, Crown, RotateCcw, Trophy } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/** Smoothly scrolls to the spotlight card (respects reduced motion). */
export function scrollToSpotlight(reduce: boolean | null) {
  document.getElementById("spotlight")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

const TIERS = [
  {
    key: "save",
    icon: RotateCcw,
    price: "$2",
    name: "Save",
    cls: "border-emerald-400/30 bg-emerald-500/[0.07]",
    accent: "text-emerald-300",
    perks: [
      "Resets the clock to 60:00",
      "Your name, @handle and link (YouTube, Twitch, TikTok, Instagram or X) in the homepage spotlight",
      "Optional video playing under your card",
      "Live click tracking on your link",
      "A permanent /savior page to share",
    ],
  },
  {
    key: "mega",
    icon: Crown,
    price: "$10",
    name: "Mega Savior",
    cls: "border-amber-300/40 bg-amber-400/[0.08]",
    accent: "gold-text",
    perks: ["Everything in Save", "Gold crown on your avatar", "Animated gold spotlight frame", "Gold battle log entry"],
  },
] as const;

/**
 * "Savior Reward" pill under the clock's buttons. The pill scrolls to the spotlight; the chevron
 * (or hovering on desktop) opens a small panel listing what $2 and $10 get you.
 */
export default function RewardBadge({ onSave, onMega, disabled }: { onSave: () => void; onMega: () => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const panelId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Hover only opens the panel on devices with a real pointer, so a tap never opens and scrolls at once.
  const canHover = useRef(false);

  useEffect(() => {
    canHover.current = matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const hover = (next: boolean) => {
    if (!canHover.current) return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpen(next), next ? 120 : 220);
  };

  return (
    <div ref={wrap} className="relative mx-auto mt-4 w-full max-w-2xl sm:mt-5" onMouseEnter={() => hover(true)} onMouseLeave={() => hover(false)}>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.4 }}
        className="mx-auto flex w-fit max-w-full items-stretch overflow-hidden rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-400/[0.16] via-amber-300/[0.08] to-emerald-400/[0.12] shadow-[0_0_28px_-6px_rgba(251,191,36,.45)] backdrop-blur"
      >
        <button
          type="button"
          onClick={() => scrollToSpotlight(reduce)}
          className="flex min-w-0 items-center gap-2 py-2 pl-3 pr-2 text-left transition hover:bg-white/[0.06] sm:pl-4"
          aria-label="Savior Reward: Homepage Spotlight plus a permanent savior page. Go to the spotlight."
        >
          <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
          <span className="text-[12px] leading-tight text-slate-200 sm:text-[13px]">
            <span className="font-bold uppercase tracking-[0.08em] text-amber-200">Savior Reward:</span>{" "}
            <span className="font-semibold text-white">Homepage Spotlight + Permanent /savior Page</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? "Hide what saviors get" : "Show what saviors get"}
          className="grid w-9 shrink-0 place-items-center border-l border-amber-300/30 text-amber-200 transition hover:bg-white/[0.08]"
        >
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown className="h-4 w-4" />
          </motion.span>
        </button>
      </motion.div>

      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            role="region"
            aria-label="What saviors get"
            initial={{ opacity: 0, x: "-50%", y: -6, scale: 0.98 }}
            animate={{ opacity: 1, x: "-50%", y: 0, scale: 1 }}
            exit={{ opacity: 0, x: "-50%", y: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="absolute left-1/2 top-full z-40 mt-2 w-[min(100%,34rem)] rounded-2xl border border-white/15 bg-[#080b13]/95 p-3 text-left shadow-[0_24px_60px_-12px_rgba(0,0,0,.8)] backdrop-blur-xl sm:p-4"
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              {TIERS.map((t) => (
                <div key={t.key} className={`rounded-xl border p-3 ${t.cls}`}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold">
                      <t.icon className={`h-4 w-4 ${t.key === "mega" ? "text-amber-300" : "text-emerald-300"}`} />
                      <span className={t.accent}>{t.name}</span>
                    </span>
                    <span className="rounded-md bg-black/30 px-1.5 py-0.5 font-mono text-sm font-extrabold text-white">{t.price}</span>
                  </div>
                  <ul className="mt-2 space-y-1 text-[12px] leading-snug text-slate-300">
                    {t.perks.map((p) => (
                      <li key={p} className="flex gap-1.5">
                        <span className={t.key === "mega" ? "text-amber-300" : "text-emerald-400"}>✓</span>
                        {p}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setOpen(false);
                      (t.key === "mega" ? onMega : onSave)();
                    }}
                    className={`arcade mt-3 h-9 w-full rounded-lg text-[12px] normal-case tracking-normal ${t.key === "mega" ? "arcade-gold" : "arcade-emerald"}`}
                  >
                    {disabled ? "Opens when the clock runs" : t.key === "mega" ? "Go Mega for $10" : "Save it for $2"}
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                scrollToSpotlight(reduce);
              }}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-semibold text-slate-400 transition hover:text-white"
            >
              See the current spotlight <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
