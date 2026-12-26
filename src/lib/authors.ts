// Authors shown in blog bylines, on /author/<slug>, and as the Person in structured data (BlogPosting.author,
// Organization.founder). Keep the bio factual and in line with how the site actually works (/rules).

export type Author = {
  slug: string;
  name: string;
  jobTitle: string;
  /** One-paragraph bio, shown on the author page and in /llms-full.txt. */
  bio: string;
  /** Short line under bylines. */
  short: string;
  knowsAbout: string[];
  /** Square headshot in /public (512×512), plus a 160×160 copy for small avatars. */
  image: string;
  imageSmall: string;
  /** Profile links (https) for Person.sameAs and the author page; add when the author provides them. */
  sameAs: string[];
};

export const AUTHOR: Author = {
  slug: "jayesh-shewale",
  name: "Jayesh Shewale",
  jobTitle: "Indie builder and creator",
  short: "Indie builder and creator of dontletitdie.online, focused on interactive web experiments and 2D animation.",
  bio:
    "Jayesh Shewale is an indie builder and creator focused on interactive web experiments and 2D animation. " +
    "He built dontletitdie.online, a 60-minute countdown shared by the whole internet, with Astro 5, React 19, " +
    "TypeScript, Tailwind CSS, Framer Motion, and Cloudflare Pages, Workers and D1. The site features creator " +
    "spotlights, the gold Mega Savior crown, sabotage with a 10-second panic floor, a Hall of Fame of the longest " +
    "spotlight holds, and seasons that end when the clock hits 00:00.",
  knowsAbout: [
    "Interactive web experiments",
    "2D animation",
    "Astro",
    "React",
    "TypeScript",
    "Tailwind CSS",
    "Framer Motion",
    "Cloudflare Pages",
    "Cloudflare Workers",
    "Cloudflare D1",
  ],
  image: "/authors/jayesh-shewale.jpg",
  imageSmall: "/authors/jayesh-shewale-160.jpg",
  sameAs: ["https://www.instagram.com/the_souvenir_/"],
};

export const authorPath = (a: Author = AUTHOR) => `/author/${a.slug}`;
