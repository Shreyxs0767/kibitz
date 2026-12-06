import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Public pages only: Home, Profile and "My mistakes" are personal, so search engines skip them.
const PAGES = ["", "/review", "/play", "/puzzles", "/puzzles/daily", "/learn", "/learn/openings", "/learn/classics", "/learn/glossary", "/learn/ratings"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path) => ({ url: `${SITE_URL}${path}`, priority: path === "" || path === "/review" ? 1 : 0.7 }));
}
