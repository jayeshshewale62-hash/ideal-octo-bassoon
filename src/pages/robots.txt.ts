import type { APIRoute } from "astro";
import { getConfig } from "@/lib/config";

export const GET: APIRoute = ({ locals }) => {
  const { appUrl } = getConfig(locals);
  const body = `User-agent: *
Allow: /
Allow: /rules
Allow: /creators
Allow: /terms
Allow: /refund
Allow: /privacy
Allow: /moderation
Allow: /contact
Allow: /savior/
Disallow: /api/
Disallow: /go/
Disallow: /admin/

Sitemap: ${appUrl}/sitemap.xml
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
};
