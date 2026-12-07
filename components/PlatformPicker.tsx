"use client";
import type { Platform } from "@/lib/types";
import { PLATFORMS } from "@/lib/validate";
import { PLATFORM_META, PlatformGlyph } from "./platform";

export default function PlatformPicker({ value, onChange }: { value: Platform; onChange: (p: Platform) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Platform">
      {PLATFORMS.map((p) => {
        const m = PLATFORM_META[p];
        const active = p === value;
        return (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(p)}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition ${
              active ? m.className : "border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07]"
            }`}
            style={active ? { boxShadow: `0 0 20px -6px ${m.glow}` } : undefined}
          >
            <PlatformGlyph platform={p} className="h-4 w-4" />
            <span className="hidden sm:inline">{m.label}</span>
          </button>
        );
      })}
    </div>
  );
}
