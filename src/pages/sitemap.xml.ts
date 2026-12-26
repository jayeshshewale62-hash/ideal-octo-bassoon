import type { APIRoute } from "astro";
import { getConfig } from "@/lib/config";
import { listSitemapSaviors } from "@/lib/db";
import { DEMO_SAVIOR_IDS } from "@/lib/demo";
import { PAGE_UPDATED } from "@/lib/schema";
import { getPosts } from "@/lib/blog";
import { authorPath } from "@/lib/authors";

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

  // Static pages: <lastmod> is the date their content last changed (lib/schema.ts PAGE_UPDATED).
  const page = (path: string, changefreq: string, priority: string) => {
    const updated = PAGE_UPDATED[path];
    return `<url><loc>${esc(cfg.appUrl + path)}</loc>${updated ? `<lastmod>${updated}</lastmod>` : ""}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
  };
  const posts = await getPosts();
  const postDate = (p: (typeof posts)[number]) => (p.data.updated ?? p.data.published).toISOString().slice(0, 10);
  const urls = [
    `<url><loc>${esc(cfg.appUrl)}/</loc><lastmod>${now}</lastmod><changefreq>always</changefreq><priority>1.0</priority></url>`,
    page("/creators", "monthly", "0.7"),
    page("/rules", "monthly", "0.6"),
    ...(posts.length
      ? [`<url><loc>${esc(cfg.appUrl)}/blog</loc><lastmod>${postDate(posts[0])}</lastmod><changefreq>daily</changefreq><priority>0.7</priority></url>`]
      : []),
    ...(posts.length
      ? [`<url><loc>${esc(cfg.appUrl + authorPath())}</loc><lastmod>${postDate(posts[0])}</lastmod><changefreq>monthly</changefreq><priority>0.4</priority></url>`]
      : []),
    ...posts.map(
      (p) => `<url><loc>${esc(`${cfg.appUrl}/blog/${p.id}`)}</loc><lastmod>${postDate(p)}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
    ),
    page("/moderation", "yearly", "0.3"),
    page("/terms", "yearly", "0.2"),
    page("/refund", "yearly", "0.2"),
    page("/privacy", "yearly", "0.2"),
    page("/contact", "yearly", "0.3"),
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
