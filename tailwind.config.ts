import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#05070D",
        safe: "#10B981",
        warn: "#F59E0B",
        crit: "#EF4444",
        gold: "#FBBF24",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      letterSpacing: {
        tightest: "-0.03em",
      },
      keyframes: {
        "spin-slow": { to: { transform: "rotate(360deg)" } },
        "edge-pulse": {
          "0%,100%": { opacity: "0.35" },
          "50%": { opacity: "0.9" },
        },
        "live-dot": {
          "0%": { transform: "scale(1)", opacity: "0.8" },
          "100%": { transform: "scale(2.6)", opacity: "0" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "spin-slow": "spin-slow 4s linear infinite",
        "edge-pulse": "edge-pulse 1s ease-in-out infinite",
        "live-dot": "live-dot 1.4s ease-out infinite",
        shimmer: "shimmer 3s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
