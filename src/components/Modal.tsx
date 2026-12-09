import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";

export default function Modal({
  open,
  onClose,
  title,
  eyebrow,
  accent = "emerald",
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  accent?: "emerald" | "crimson" | "gold" | "slate";
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Parents pass a new onClose on every render (and the page re-renders on every
  // poll), so keep it in a ref: the effect below must run only when `open` changes,
  // or it would pull focus out of the input being typed in.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const glow = {
    emerald: "from-emerald-500/25",
    crimson: "from-red-500/25",
    gold: "from-amber-400/25",
    slate: "from-slate-400/15",
  }[accent];
  const eyebrowColor = {
    emerald: "text-emerald-400",
    crimson: "text-red-400",
    gold: "text-amber-300",
    slate: "text-slate-400",
  }[accent];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className={`glass relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl outline-none sm:rounded-3xl ${
              wide ? "sm:max-w-3xl" : "sm:max-w-lg"
            }`}
          >
            <div className={`pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b ${glow} to-transparent`} />
            <div className="relative p-5 sm:p-7">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  {eyebrow && (
                    <div className={`font-mono text-[11px] uppercase tracking-[0.2em] ${eyebrowColor}`}>{eyebrow}</div>
                  )}
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tightest text-white sm:text-3xl">{title}</h2>
                </div>
                <button
                  onClick={onClose}
                  aria-label="Close"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
