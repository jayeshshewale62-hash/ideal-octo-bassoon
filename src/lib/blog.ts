import { getCollection, type CollectionEntry } from "astro:content";
import type { BlogPostMeta } from "./schema";

export type Post = CollectionEntry<"blog">;

/** Published posts, newest first. Drafts and posts dated in the future stay hidden. */
export async function getPosts(now = Date.now()): Promise<Post[]> {
  const all = await getCollection("blog", (p) => !p.data.draft && p.data.published.getTime() <= now);
  return all.sort((a, b) => b.data.published.getTime() - a.data.published.getTime() || a.id.localeCompare(b.id));
}

export const thumbPath = (slug: string) => `/blog/${slug}.jpg`;

/** Words in the Markdown body, without code, link targets, tables' pipes or HTML. */
export function wordCount(body = ""): number {
  const text = body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\]\([^)]*\)/g, "]")
    .replace(/[#>*_`|[\]-]/g, " ");
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 220));

export function postMeta(appUrl: string, p: Post): BlogPostMeta {
  return {
    slug: p.id,
    title: p.data.title,
    description: p.data.description,
    published: p.data.published,
    updated: p.data.updated,
    keyword: p.data.keyword,
    tags: p.data.tags,
    image: `${appUrl}${thumbPath(p.id)}`,
    images: [
      { url: `${appUrl}/blog/${p.id}-4x3.jpg`, width: 1200, height: 900 },
      { url: `${appUrl}/blog/${p.id}-1x1.jpg`, width: 1200, height: 1200 },
    ],
    imageAlt: p.data.thumbAlt,
    wordCount: wordCount(p.body),
    faq: p.data.faq,
  };
}

const fmt = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
export const formatPostDate = (d: Date) => fmt.format(d);
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
