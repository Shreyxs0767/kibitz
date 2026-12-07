import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Private pages (/home, /profile, /puzzles/mistakes…) aren't blocked here: they carry noindex,
    // and crawlers must be allowed to fetch a page to see that and drop it from results
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
