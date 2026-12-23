import type { APIRoute } from "astro";
import { getPosts, thumbPath } from "@/lib/blog";
import { getConfig } from "@/lib/config";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** RSS 2.0 feed of every published post (newest first). */
export const GET: APIRoute = async ({ locals }) => {
  const { appUrl } = getConfig(locals);
  const posts = await getPosts();
  const items = posts
    .map((p) => {
      const url = `${appUrl}/blog/${p.id}`;
      return `<item><title>${esc(p.data.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${p.data.published.toUTCString()}</pubDate><description>${esc(p.data.description)}</description>${p.data.tags.map((t) => `<category>${esc(t)}</category>`).join("")}<enclosure url="${appUrl}${thumbPath(p.id)}" type="image/jpeg" length="0"/></item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>dontletitdie.online blog</title>
<link>${appUrl}/blog</link>
<atom:link href="${appUrl}/blog/rss.xml" rel="self" type="application/rss+xml"/>
<description>Guides and ideas for the internet's 60-minute countdown clock.</description>
<language>en</language>
${posts[0] ? `<lastBuildDate>${(posts[0].data.updated ?? posts[0].data.published).toUTCString()}</lastBuildDate>` : ""}
${items}
</channel>
</rss>
`;
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" },
  });
};
