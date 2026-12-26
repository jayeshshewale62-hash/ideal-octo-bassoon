// Schema.org JSON-LD for every public page, built from the same data the page shows.
// Each page gets one `@graph`; nodes link to each other by `@id`, so search engines and AI answer
// engines read the site, its publisher and the app as one entity. Serialize with serializeSchema()
// only: user-submitted names and messages end up in these objects.
import { AUTHOR, authorPath, type Author } from "./authors";
import { FAQ } from "./faq";
import { PLATFORM_LABEL } from "./platforms";
import type { Savior } from "./types";

export const SITE_NAME = "dontletitdie.online";
export const SUPPORT_EMAIL = "support@dontletitdie.online";
export const SITE_DESCRIPTION =
  "One 60-minute countdown clock shared by the whole internet. Pay $2 to reset it to 60:00 and take the homepage spotlight, $10 for the gold Mega Savior crown, or $1 to sabotage 5 minutes off. If it hits 00:00, the season ends.";

/**
 * Last real content change of each static page (ISO date). Used for WebPage.dateModified and the
 * sitemap's <lastmod>: bump the date when you change what the page says.
 */
export const PAGE_UPDATED: Record<string, string> = {
  "/rules": "2026-12-11",
  "/creators": "2026-12-11",
  "/moderation": "2026-12-11",
  "/terms": "2026-12-11",
  "/refund": "2026-12-11",
  "/privacy": "2026-12-11",
  "/contact": "2026-12-10",
};

type Node = Record<string, unknown>;
export type Schema = { "@context": "https://schema.org"; "@graph": Node[] };

const graph = (...nodes: Node[]): Schema => ({ "@context": "https://schema.org", "@graph": nodes });
const ids = (appUrl: string) => ({
  website: `${appUrl}/#website`,
  org: `${appUrl}/#organization`,
  app: `${appUrl}/#webapp`,
  faq: `${appUrl}/#faq`,
});

/** Short reference to the author's Person node (the full node is on /author/<slug>). */
const personRef = (appUrl: string, a: Author = AUTHOR): Node => ({
  "@type": "Person",
  "@id": `${appUrl}${authorPath(a)}#person`,
  name: a.name,
  url: `${appUrl}${authorPath(a)}`,
  image: `${appUrl}${a.image}`,
});

function websiteNode(appUrl: string): Node {
  return {
    "@type": "WebSite",
    "@id": ids(appUrl).website,
    name: SITE_NAME,
    url: appUrl,
    description: SITE_DESCRIPTION,
    inLanguage: "en",
    publisher: { "@id": ids(appUrl).org },
  };
}

function organizationNode(appUrl: string): Node {
  return {
    "@type": "Organization",
    "@id": ids(appUrl).org,
    name: SITE_NAME,
    url: appUrl,
    logo: { "@type": "ImageObject", url: `${appUrl}/logo.png`, width: 512, height: 512 },
    founder: personRef(appUrl),
    email: SUPPORT_EMAIL,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: SUPPORT_EMAIL,
      url: `${appUrl}/contact`,
      availableLanguage: "en",
    },
  };
}

function offer(appUrl: string, name: string, price: string, description: string): Node {
  return {
    "@type": "Offer",
    name,
    description,
    price,
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
    url: appUrl,
    seller: { "@id": ids(appUrl).org },
  };
}

function webAppNode(appUrl: string): Node {
  return {
    "@type": "WebApplication",
    "@id": ids(appUrl).app,
    name: SITE_NAME,
    url: appUrl,
    description: SITE_DESCRIPTION,
    applicationCategory: "EntertainmentApplication",
    operatingSystem: "All",
    browserRequirements: "Requires JavaScript",
    image: `${appUrl}/og.png`,
    publisher: { "@id": ids(appUrl).org },
    offers: [
      offer(appUrl, "Standard Save", "2.00", "Resets the global clock to 60:00 and puts your profile in the homepage spotlight."),
      offer(appUrl, "Mega Savior", "10.00", "The same reset to 60:00, plus a gold crown, a gold spotlight frame and a gold battle-log entry."),
      offer(appUrl, "Sabotage", "1.00", "Takes 5:00 off the global clock; it can never push the clock below 00:10."),
    ],
  };
}

/** The visible homepage FAQ, word for word (same FAQ array the accordion renders). */
function faqNode(appUrl: string): Node {
  return {
    "@type": "FAQPage",
    "@id": ids(appUrl).faq,
    url: `${appUrl}/`,
    isPartOf: { "@id": ids(appUrl).website },
    mainEntity: FAQ.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

type Crumb = { name: string; url: string };
function breadcrumbNode(pageUrl: string, crumbs: Crumb[]): Node {
  return {
    "@type": "BreadcrumbList",
    "@id": `${pageUrl}#breadcrumb`,
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.url })),
  };
}

/** `/`: WebSite + Organization + WebApplication (with the three offers) + FAQPage. */
export function homeSchema(appUrl: string): Schema {
  return graph(websiteNode(appUrl), organizationNode(appUrl), webAppNode(appUrl), faqNode(appUrl));
}

/** Content pages (`/rules`, `/moderation`, `/creators`): WebPage + BreadcrumbList (Home → page). */
export function webPageSchema(appUrl: string, page: { path: string; name: string; title: string; description: string }): Schema {
  const url = `${appUrl}${page.path}`;
  const updated = PAGE_UPDATED[page.path];
  return graph(
    {
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: page.title,
      description: page.description,
      inLanguage: "en",
      isPartOf: { "@id": ids(appUrl).website },
      publisher: { "@id": ids(appUrl).org },
      breadcrumb: { "@id": `${url}#breadcrumb` },
      ...(updated ? { dateModified: updated } : {}),
    },
    breadcrumbNode(url, [
      { name: "Home", url: `${appUrl}/` },
      { name: page.name, url },
    ]),
  );
}

/** `/savior/[id]`: ProfilePage about a Person, + BreadcrumbList (Home → Saviors → @handle). */
export function saviorSchema(appUrl: string, s: Savior): Schema {
  const url = `${appUrl}/savior/${s.id}`;
  const person = `${url}#person`;
  const platform = PLATFORM_LABEL[s.platform];
  return graph(
    {
      "@type": "ProfilePage",
      "@id": `${url}#webpage`,
      url,
      name: `${s.name} (@${s.handle}) on ${SITE_NAME}`,
      isPartOf: { "@id": ids(appUrl).website },
      breadcrumb: { "@id": `${url}#breadcrumb` },
      mainEntity: { "@id": person },
      dateCreated: new Date(s.claimed_at_ms).toISOString(),
      ...(s.dethroned_at_ms ? { dateModified: new Date(s.dethroned_at_ms).toISOString() } : {}),
    },
    {
      "@type": "Person",
      "@id": person,
      name: s.name,
      alternateName: `@${s.handle}`,
      identifier: s.handle,
      url,
      // The profile link is checked to be an https link on the creator's own platform when it's submitted.
      sameAs: [s.profile_url],
      description: s.message
        ? `${platform} creator. “${s.message}”`
        : `${platform} creator who saved the internet's 60-minute clock on ${SITE_NAME}.`,
      knowsAbout: `${platform} content creation`,
      interactionStatistic: {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/FollowAction",
        userInteractionCount: s.clicks,
      },
    },
    breadcrumbNode(url, [
      { name: "Home", url: `${appUrl}/` },
      // There is no separate index page: the Hall of Fame section is where saviors are listed.
      { name: "Saviors", url: `${appUrl}/#hall-of-fame` },
      { name: `@${s.handle}`, url },
    ]),
  );
}

export type BlogPostMeta = {
  slug: string;
  title: string;
  description: string;
  published: Date;
  updated?: Date;
  keyword: string;
  tags: string[];
  /** 1200×630 thumbnail (og:image and first in the article's image list). */
  image: string;
  /** The same thumbnail as 4:3 and 1:1 crops (Google recommends several ratios for articles). */
  images: { url: string; width: number; height: number }[];
  imageAlt: string;
  wordCount: number;
  faq: { q: string; a: string }[];
};

const blogPostingNode = (appUrl: string, p: BlogPostMeta): Node => {
  const url = `${appUrl}/blog/${p.slug}`;
  return {
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    url,
    mainEntityOfPage: { "@id": `${url}#webpage` },
    headline: p.title,
    description: p.description,
    image: [{ url: p.image, width: 1200, height: 630 }, ...p.images].map((i) => ({
      "@type": "ImageObject",
      url: i.url,
      width: i.width,
      height: i.height,
      caption: p.imageAlt,
    })),
    datePublished: p.published.toISOString(),
    dateModified: (p.updated ?? p.published).toISOString(),
    author: personRef(appUrl),
    publisher: { "@id": ids(appUrl).org },
    // Nodes defined on other pages are written out (with their @id) so this page's graph stands alone.
    isPartOf: { "@type": "Blog", "@id": `${appUrl}/blog#blog`, name: `The ${SITE_NAME} blog`, url: `${appUrl}/blog` },
    inLanguage: "en",
    wordCount: p.wordCount,
    keywords: [p.keyword, ...p.tags].join(", "),
    about: { "@type": "WebApplication", "@id": ids(appUrl).app, name: SITE_NAME, url: appUrl },
  };
};

/** `/blog`: Blog (listing every post) + BreadcrumbList (Home → Blog). */
export function blogIndexSchema(appUrl: string, posts: BlogPostMeta[], page: { title: string; description: string }): Schema {
  const url = `${appUrl}/blog`;
  return graph(
    websiteNode(appUrl),
    organizationNode(appUrl),
    {
      "@type": "Blog",
      "@id": `${url}#blog`,
      url,
      name: page.title,
      description: page.description,
      inLanguage: "en",
      isPartOf: { "@id": ids(appUrl).website },
      publisher: { "@id": ids(appUrl).org },
      breadcrumb: { "@id": `${url}#breadcrumb` },
      blogPost: posts.map((p) => ({
        "@type": "BlogPosting",
        "@id": `${appUrl}/blog/${p.slug}#article`,
        url: `${appUrl}/blog/${p.slug}`,
        headline: p.title,
        datePublished: p.published.toISOString(),
        image: p.image,
      })),
    },
    breadcrumbNode(url, [
      { name: "Home", url: `${appUrl}/` },
      { name: "Blog", url },
    ]),
  );
}

/**
 * `/blog/[slug]`: WebPage + BlogPosting + FAQPage (the FAQ shown at the end of the post, word for word)
 * + BreadcrumbList (Home → Blog → post).
 */
export function blogPostSchema(appUrl: string, p: BlogPostMeta): Schema {
  const url = `${appUrl}/blog/${p.slug}`;
  return graph(
    websiteNode(appUrl),
    organizationNode(appUrl),
    {
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: p.title,
      description: p.description,
      inLanguage: "en",
      isPartOf: { "@id": ids(appUrl).website },
      primaryImageOfPage: { "@type": "ImageObject", url: p.image },
      breadcrumb: { "@id": `${url}#breadcrumb` },
      datePublished: p.published.toISOString(),
      dateModified: (p.updated ?? p.published).toISOString(),
    },
    blogPostingNode(appUrl, p),
    {
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      url,
      isPartOf: { "@id": `${url}#webpage` },
      mainEntity: p.faq.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
    breadcrumbNode(url, [
      { name: "Home", url: `${appUrl}/` },
      { name: "Blog", url: `${appUrl}/blog` },
      { name: p.title, url },
    ]),
  );
}

/** `/author/[slug]`: ProfilePage about the author (full Person node) + BreadcrumbList (Home → Blog → name). */
export function authorSchema(appUrl: string, a: Author, posts: { slug: string; title: string }[]): Schema {
  const url = `${appUrl}${authorPath(a)}`;
  return graph(
    websiteNode(appUrl),
    organizationNode(appUrl),
    {
      "@type": "ProfilePage",
      "@id": `${url}#webpage`,
      url,
      name: `${a.name}, ${a.jobTitle}`,
      inLanguage: "en",
      isPartOf: { "@id": ids(appUrl).website },
      breadcrumb: { "@id": `${url}#breadcrumb` },
      mainEntity: { "@id": `${url}#person` },
    },
    {
      ...personRef(appUrl, a),
      jobTitle: a.jobTitle,
      description: a.bio,
      image: { "@type": "ImageObject", url: `${appUrl}${a.image}`, width: 512, height: 512, caption: a.name },
      knowsAbout: a.knowsAbout,
      worksFor: { "@id": ids(appUrl).org },
      ...(a.sameAs.length ? { sameAs: a.sameAs } : {}),
    },
    // The posts this person wrote (each BlogPosting names them as author).
    {
      "@type": "ItemList",
      "@id": `${url}#posts`,
      name: `Posts by ${a.name}`,
      itemListElement: posts.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${appUrl}/blog/${p.slug}`, name: p.title })),
    },
    breadcrumbNode(url, [
      { name: "Home", url: `${appUrl}/` },
      { name: "Blog", url: `${appUrl}/blog` },
      { name: a.name, url },
    ]),
  );
}

/**
 * JSON for `<script type="application/ld+json">`. Escapes `<`, `>` and `&` (and the JS line separators)
 * as \uXXXX: JSON parsers read them back unchanged, but `</script>` or `<!--` in a creator's name or
 * message can never close the tag or open markup.
 */
export function serializeSchema(schema: Schema | Schema[] | null | undefined): string {
  if (!schema) return "";
  return JSON.stringify(schema)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
