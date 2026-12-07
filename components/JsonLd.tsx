import { SITE_URL } from "@/lib/site";

/** Structured data for search engines (schema.org), rendered as a script tag. */
export function JsonLd({ data }: { data: object }) {
  // "<" is escaped so text inside the data can never close the script tag
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** A BreadcrumbList from [name, path] pairs, starting after Home. */
export function breadcrumbs(...trail: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["Kibitz", "/"], ...trail].map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: `${SITE_URL}${path === "/" ? "" : path}`,
    })),
  };
}

/** An FAQPage from [question, answer] pairs. */
export function faqPage(faq: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
}

/** Who and what Kibitz is: shown once, on the home page. */
export const SITE_GRAPH = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "Kibitz Chess",
      alternateName: "Kibitz",
      description: "Free, unlimited chess game reviews with Stockfish 19 and a coach that explains every move.",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Kibitz Chess",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
    },
    {
      "@type": "SoftwareApplication",
      name: "Kibitz Chess",
      url: SITE_URL,
      applicationCategory: "GameApplication",
      applicationSubCategory: "Chess analysis",
      operatingSystem: "Any (runs in the browser)",
      description:
        "Free chess game review: paste a PGN or import from Chess.com or Lichess, and Stockfish 19 grades every move while Kibby the coach explains it.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: [
        "Unlimited chess game reviews",
        "Stockfish 19 analysis in your browser",
        "Move-by-move explanations",
        "Puzzles from your own mistakes",
        "Chess.com and Lichess import",
        "17 chess bots",
      ],
    },
  ],
};
