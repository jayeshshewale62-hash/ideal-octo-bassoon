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
  vite: {
    build: { assetsInlineLimit: 0 },
  },
});
