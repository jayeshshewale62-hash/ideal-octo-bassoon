import type { Platform } from "@/lib/types";

export const PLATFORM_META: Record<
  Platform,
  { label: string; short: string; color: string; glow: string; className: string; placeholder: string }
> = {
  youtube: {
    label: "YouTube",
    short: "YT",
    color: "#FF0033",
    glow: "rgba(255,0,51,0.55)",
    className: "border-[#FF0033]/50 bg-[#FF0033]/15 text-[#ff6b84]",
    placeholder: "https://www.youtube.com/@yourchannel",
  },
  instagram: {
    label: "Instagram",
    short: "IG",
    color: "#E1306C",
    glow: "rgba(225,48,108,0.55)",
    className: "border-[#E1306C]/50 bg-gradient-to-r from-[#833AB4]/25 via-[#E1306C]/20 to-[#F77737]/20 text-[#ff7aa8]",
    placeholder: "https://www.instagram.com/yourhandle",
  },
  x: {
    label: "X",
    short: "X",
    color: "#E5E7EB",
    glow: "rgba(229,231,235,0.4)",
    className: "border-white/40 bg-white/10 text-white",
    placeholder: "https://x.com/yourhandle",
  },
  tiktok: {
    label: "TikTok",
    short: "TT",
    color: "#25F4EE",
    glow: "rgba(37,244,238,0.5)",
    className: "border-[#25F4EE]/50 bg-[#25F4EE]/10 text-[#7ffaf6] shadow-[2px_0_0_rgba(254,44,85,0.45)]",
    placeholder: "https://www.tiktok.com/@yourhandle",
  },
  twitch: {
    label: "Twitch",
    short: "TW",
    color: "#9146FF",
    glow: "rgba(145,70,255,0.55)",
    className: "border-[#9146FF]/60 bg-[#9146FF]/15 text-[#c4a1ff]",
    placeholder: "https://www.twitch.tv/yourchannel",
  },
};

export function PlatformGlyph({ platform, className = "h-3.5 w-3.5" }: { platform: Platform; className?: string }) {
  switch (platform) {
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
          <path d="M18.2 2.3h3.4l-7.4 8.4 8.7 11.5h-6.8l-5.3-7-6.1 7H1.3l7.9-9L.9 2.3h7l4.8 6.4 5.5-6.4zm-1.2 17.9h1.9L7 4.2H5l12 16z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
          <path d="M19.6 6.7a4.8 4.8 0 0 1-3.8-4.2V2h-3.4v13.6a2.9 2.9 0 1 1-2-2.7V9.4a6.3 6.3 0 1 0 5.4 6.2V8.8a8.2 8.2 0 0 0 3.8 1.2V6.7z" />
        </svg>
      );
    case "twitch":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
          <path d="M4.3 2 2.5 6.4v14h4.8V23h2.7l2.6-2.6h3.9l5.2-5.2V2H4.3zm15.6 12.3-3 3h-4.8l-2.6 2.6v-2.6H5.6V3.8h14.3v10.5z" />
          <path d="M15.6 7.1h1.8v5.3h-1.8zM10.8 7.1h1.8v5.3h-1.8z" />
        </svg>
      );
  }
}

export function PlatformBadge({ platform, size = "sm" }: { platform: Platform; size?: "sm" | "md" }) {
  const m = PLATFORM_META[platform];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-sans font-semibold uppercase tracking-[0.12em] ${m.className} ${
        size === "md" ? "px-2.5 py-1 text-[11px]" : "px-2 py-0.5 text-[10px]"
      }`}
      style={{ boxShadow: `0 0 18px -4px ${m.glow}` }}
    >
      <PlatformGlyph platform={platform} className={size === "md" ? "h-3.5 w-3.5" : "h-3 w-3"} />
      {m.label}
    </span>
  );
}
