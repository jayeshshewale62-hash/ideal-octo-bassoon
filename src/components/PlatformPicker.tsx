import type { Platform } from "@/lib/types";
import { PLATFORMS } from "@/lib/validate";
import { PLATFORM_META, PlatformGlyph } from "./platform";

export default function PlatformPicker({ value, onChange }: { value: Platform; onChange: (p: Platform) => void }) {
  return (
    <div className="grid grid-cols-5 gap-1.5 sm:gap-2" role="radiogroup" aria-label="Platform">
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
            aria-label={m.label}
            className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl border text-[10px] font-semibold transition ${
              active ? m.className : "border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07]"
            }`}
            style={active ? { boxShadow: `0 0 20px -6px ${m.glow}` } : undefined}
          >
            <PlatformGlyph platform={p} className="h-4 w-4" />
            <span className="leading-none">{m.label}</span>
          </button>
        );
      })}
    </div>
  );
}
