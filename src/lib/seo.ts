import { FAQ } from "./faq";
import type { Savior } from "./types";
import { PLATFORM_LABEL } from "./platforms";

export const SITE_NAME = "dontletitdie.online";
export const DEFAULT_DESCRIPTION =
  "A real-time 60-minute internet countdown. Creators pay $2 to reset the clock and hijack the homepage spotlight, $10 for a gold Mega Savior crown, or $1 to sabotage 5 minutes off. If it hits zero, the season dies and a new one begins.";

export function webAppJsonLd(appUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    url: `${appUrl}/`,
    description: DEFAULT_DESCRIPTION,
    applicationCategory: "EntertainmentApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    image: `${appUrl}/og.png`,
    publisher: { "@type": "Organization", name: SITE_NAME, url: `${appUrl}/`, logo: `${appUrl}/logo.png` },
    offers: [
      { "@type": "Offer", name: "Reset to 60:00", price: "2.00", priceCurrency: "USD" },
      { "@type": "Offer", name: "Mega Savior", price: "10.00", priceCurrency: "USD" },
      { "@type": "Offer", name: "Sabotage (−5:00)", price: "1.00", priceCurrency: "USD" },
    ],
  };
}

export function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

export function profileJsonLd(appUrl: string, s: Savior) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${appUrl}/savior/${s.id}`,
    dateCreated: new Date(s.claimed_at_ms).toISOString(),
    ...(s.dethroned_at_ms ? { dateModified: new Date(s.dethroned_at_ms).toISOString() } : {}),
    mainEntity: {
      "@type": "Person",
      name: s.name,
      alternateName: `@${s.handle}`,
      identifier: s.handle,
      description: s.message || `${s.name} saved the internet's 60-minute clock on ${SITE_NAME}.`,
      sameAs: [s.profile_url],
      interactionStatistic: {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/FollowAction",
        userInteractionCount: s.clicks,
      },
      knowsAbout: `${PLATFORM_LABEL[s.platform]} content creation`,
    },
  };
}

/** Safe JSON for <script type="application/ld+json">. */
export function ldJson(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
