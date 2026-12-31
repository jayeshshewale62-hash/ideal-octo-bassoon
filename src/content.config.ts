import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

// Blog posts: one Markdown file per post in src/content/blog/<slug>.md.
// Thumbnails are rendered by scripts/blog-thumbs.mjs into public/blog/<slug>.jpg (1200×630) from the
// thumb* fields below. Facts in posts must match /rules, /creators and the homepage FAQ.
const blog = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/blog" }),
  schema: z.object({
    /** <h1> and the article headline. Keep it under ~70 characters. */
    title: z.string().max(90),
    /** <title> tag when it should differ from `title` (shorter, keyword first). */
    seoTitle: z.string().max(70).optional(),
    /** Meta description: 120–160 characters, says what the reader gets. */
    description: z.string().min(80).max(170),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    /** The search phrase the post is written to answer. */
    keyword: z.string(),
    tags: z.array(z.string()).default([]),
    /** Short headline drawn on the thumbnail (2–6 words). */
    thumbTitle: z.string().max(48),
    /** One emoji shown large on the thumbnail. */
    thumbIcon: z.string(),
    thumbAccent: z.enum(["emerald", "crimson", "gold", "sky", "violet"]).default("emerald"),
    /** Clock readout drawn on the thumbnail (e.g. "60:00", "00:00"); defaults to the accent's own. */
    thumbClock: z.string().max(8).optional(),
    thumbAlt: z.string(),
    /**
     * 3–5 one-sentence facts shown in a "Key takeaways" box under the title, and in /llms-full.txt.
     * Each must stand on its own when quoted (name the site, give the number), e.g. "A $1 sabotage on
     * dontletitdie.online takes 5 minutes off the clock but never pushes it below 00:10."
     */
    takeaways: z.array(z.string().min(30).max(220)).min(3).max(5),
    /** Shown on the page and as FAQPage JSON-LD: keep the two identical (they come from here). */
    faq: z.array(z.object({ q: z.string(), a: z.string() })).min(3).max(8),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
