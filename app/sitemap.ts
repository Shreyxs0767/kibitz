import type { MetadataRoute } from "next";
import { BLOG_POSTS } from "@/lib/content/blog";
import { SEO_PAGES } from "@/lib/content/seo";
import { SITE_URL } from "@/lib/site";

// Public pages only: Home, Profile and "My mistakes" are personal, so search engines skip them.
const PAGES = [
  "",
  "/review",
  ...SEO_PAGES.map((p) => `/${p.slug}`),
  "/play",
  "/puzzles",
  "/puzzles/daily",
  "/learn",
  "/learn/openings",
  "/learn/classics",
  "/learn/glossary",
  "/learn/ratings",
  "/blog",
  ...BLOG_POSTS.map((p) => `/blog/${p.slug}`),
  "/faq",
  "/privacy",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path) => ({ url: `${SITE_URL}${path}`, priority: path === "" || path === "/review" ? 1 : 0.7 }));
}
