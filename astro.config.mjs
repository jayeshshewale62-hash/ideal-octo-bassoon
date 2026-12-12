// @ts-check
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwind from "@astrojs/tailwind";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: process.env.PUBLIC_APP_URL || "https://dontletitdie.online",
  output: "server",
  adapter: cloudflare({
    platformProxy: { enabled: true },
    imageService: "passthrough",
  }),
  integrations: [react(), tailwind({ applyBaseStyles: false })],
  security: { checkOrigin: false },
  // The stylesheet (~11 KB gzipped) goes inside the HTML: one round trip fewer before first paint.
  build: { inlineStylesheets: "always" },
  vite: {
    build: { assetsInlineLimit: 0 },
    // React 19's browser server build needs MessageChannel, which Workers only expose on
    // compatibility dates >= 2025-08-15. The edge build works on any compatibility_date.
    resolve: process.env.NODE_ENV === "production" || process.argv.includes("build")
      ? { alias: { "react-dom/server": "react-dom/server.edge" } }
      : {},
  },
});
