import type { APIRoute } from "astro";
import { getPosts } from "@/lib/blog";
import { getConfig } from "@/lib/config";
import { AUTHOR, authorPath } from "@/lib/authors";
import { FAQ } from "@/lib/faq";
import { PRICING, STEPS, WHAT_IS } from "@/lib/howItWorks";

// /llms-full.txt — the whole site's written content in one Markdown file for AI tools (companion to
// /llms.txt, see https://llmstxt.org): what the site is, the prices, the homepage FAQ and every blog post
// in full. Everything here comes from the same sources the pages render, so the two can't disagree.

/** Root-relative Markdown links → absolute, so a quoted passage still links to the right page. */
const absolute = (md: string, u: string) => md.replace(/\]\((\/[^)\s]*)\)/g, (_, path) => `](${u}${path})`);

export const GET: APIRoute = async ({ locals }) => {
  const { appUrl: u } = getConfig(locals);
  const posts = await getPosts();

  const parts = [
    `# dontletitdie.online — full text`,
    `> ${WHAT_IS}`,
    `Source: ${u}/ · Short version: ${u}/llms.txt · Rules: ${u}/rules · Blog: ${u}/blog`,
    `## Who made it\n\n${AUTHOR.bio} (${u}${authorPath()})`,
    `## How it works\n\n${STEPS.map((s, i) => `${i + 1}. **${s.action}.** ${s.text}`).join("\n")}`,
    `## Pricing (USD)\n\n${PRICING.map((p) => `- **${p.action}, ${p.price}**: ${p.effect}`).join("\n")}`,
    `## Frequently asked questions\n\n${FAQ.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}`,
    `## Blog posts (${posts.length})`,
    ...posts.map((p) => {
      const d = p.data;
      const dates = `Published ${d.published.toISOString().slice(0, 10)}${d.updated ? `, updated ${d.updated.toISOString().slice(0, 10)}` : ""}`;
      return [
        `---\n\n# ${d.title}`,
        `URL: ${u}/blog/${p.id}\nBy ${AUTHOR.name} · ${dates}\n\n${d.description}`,
        `## Key takeaways\n\n${d.takeaways.map((t) => `- ${t}`).join("\n")}`,
        absolute((p.body ?? "").trim(), u),
        `## Frequently asked questions\n\n${d.faq.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}`,
      ].join("\n\n");
    }),
  ];

  return new Response(parts.join("\n\n") + "\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=600" },
  });
};
