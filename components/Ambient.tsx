"use client";
import { motion } from "framer-motion";
import type { ClockStatus } from "@/lib/types";

const AURA: Record<ClockStatus, string> = {
  safe: "radial-gradient(closest-side, rgba(16,185,129,0.38), rgba(16,185,129,0.10) 55%, transparent)",
  warning: "radial-gradient(closest-side, rgba(245,158,11,0.40), rgba(245,158,11,0.10) 55%, transparent)",
  critical: "radial-gradient(closest-side, rgba(239,68,68,0.48), rgba(239,68,68,0.12) 55%, transparent)",
  locked: "radial-gradient(closest-side, rgba(251,191,36,0.34), rgba(148,163,184,0.06) 60%, transparent)",
};

/** Fixed atmosphere: dot grid, film grain, state-colored spotlight and critical vignette. */
export default function Ambient({ status }: { status: ClockStatus }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="bg-dot-grid absolute inset-0" />
      {(Object.keys(AURA) as ClockStatus[]).map((s) => (
        <motion.div
          key={s}
          className="absolute left-1/2 top-[-12vh] h-[115vh] w-[160vw] sm:top-[-20vh] sm:w-[110vw]"
          style={{ background: AURA[s], x: "-50%" }}
          initial={false}
          animate={{
            opacity: status === s ? 1 : 0,
            scale: status === s && s === "critical" ? [1, 1.06, 1] : 1,
          }}
          transition={{
            opacity: { duration: 1.2, ease: "easeInOut" },
            scale: { duration: 1, repeat: status === "critical" ? Infinity : 0, ease: "easeInOut" },
          }}
        />
      ))}
      {status === "locked" && <div className="absolute inset-0 bg-slate-950/40 backdrop-grayscale" />}
      {status === "critical" && (
        <div
          className="absolute inset-0 animate-edge-pulse"
          style={{ boxShadow: "inset 0 0 120px 30px rgba(239,68,68,0.45), inset 0 0 30px 4px rgba(239,68,68,0.5)" }}
        />
      )}
      <div className="bg-grain absolute inset-0" />
    </div>
  );
}
