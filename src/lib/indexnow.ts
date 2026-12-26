/**
 * IndexNow (https://www.indexnow.org): tells Bing, Yandex, Seznam, Naver, Yep and the other
 * participating search engines that pages changed, so they recrawl them quickly. One POST to
 * api.indexnow.org is shared with every participating engine. The key is public by design: it is
 * served at /<key>.txt to prove the site owns the submissions.
 */
export const INDEXNOW_KEY = "05b1a525623958f118a97f0dd42c1969";

export async function submitIndexNow(appUrl: string, urls: string[]): Promise<{ ok: boolean; status: number; count: number }> {
  const host = new URL(appUrl).host;
  const urlList = [...new Set(urls)].filter((u) => {
    try {
      return new URL(u).host === host;
    } catch {
      return false;
    }
  });
  if (!urlList.length || host.startsWith("localhost")) return { ok: false, status: 0, count: 0 };
  const body = JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${appUrl}/${INDEXNOW_KEY}.txt`, urlList: urlList.slice(0, 10000) });
  const post = (endpoint: string) =>
    fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body });
  // 200 = accepted, 202 = accepted (key check pending); anything else is a failure worth logging.
  const accepted = (s: number) => s === 200 || s === 202;
  let res = await post("https://api.indexnow.org/indexnow");
  // The shared endpoint sometimes answers 429 or 5xx; Bing's own endpoint takes the same request (and
  // shares it with the other IndexNow engines).
  if (!accepted(res.status)) res = await post("https://www.bing.com/indexnow");
  return { ok: accepted(res.status), status: res.status, count: urlList.length };
}

/** Every <loc> in the site's own sitemap. */
export async function sitemapUrls(appUrl: string): Promise<string[]> {
  const res = await fetch(`${appUrl}/sitemap.xml`, { headers: { "User-Agent": "dontletitdie-indexnow" } });
  if (!res.ok) throw new Error(`sitemap ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
}
