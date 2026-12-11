import type { APIRoute } from "astro";
import { getConfig } from "@/lib/config";
import { listSitemapSaviors } from "@/lib/db";
import { DEMO_SAVIOR_IDS } from "@/lib/demo";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const GET: APIRoute = async ({ locals }) => {
  const cfg = getConfig(locals);
  const now = new Date().toISOString();

  let saviors: { id: string; lastmod: number }[] = [];
  if (cfg.demo) saviors = DEMO_SAVIOR_IDS.map((id) => ({ id, lastmod: Date.now() }));
  else {
    try {
      saviors = await listSitemapSaviors(cfg.db!);
    } catch (err) {
      console.error("[sitemap]", err);
    }
  }

  const urls = [
    `<url><loc>${esc(cfg.appUrl)}/</loc><lastmod>${now}</lastmod><changefreq>always</changefreq><priority>1.0</priority></url>`,
    `<url><loc>${esc(cfg.appUrl)}/rules</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
    `<url><loc>${esc(cfg.appUrl)}/creators</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>`,
    `<url><loc>${esc(cfg.appUrl)}/terms</loc><changefreq>yearly</changefreq><priority>0.2</priority></url>`,
    `<url><loc>${esc(cfg.appUrl)}/contact</loc><changefreq>yearly</changefreq><priority>0.3</priority></url>`,
    `<url><loc>${esc(cfg.appUrl)}/refund</loc><changefreq>yearly</changefreq><priority>0.2</priority></url>`,
    `<url><loc>${esc(cfg.appUrl)}/moderation</loc><changefreq>yearly</changefreq><priority>0.3</priority></url>`,
    `<url><loc>${esc(cfg.appUrl)}/privacy</loc><changefreq>yearly</changefreq><priority>0.2</priority></url>`,
    ...saviors.map(
      (s) =>
        `<url><loc>${esc(`${cfg.appUrl}/savior/${s.id}`)}</loc><lastmod>${new Date(s.lastmod).toISOString()}</lastmod><changefreq>daily</changefreq><priority>0.7</priority></url>`,
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
};
