import type { Metadata } from "next";
import Link from "next/link";
import { breadcrumbs, JsonLd } from "@/components/JsonLd";
import { BLOG_POSTS } from "@/lib/content/blog";

export const metadata: Metadata = {
  title: "Chess Improvement Guides – Kibitz Blog",
  description: "Short, practical guides on reviewing your chess games, understanding blunders and mistakes, and what accuracy really measures.",
  alternates: { canonical: "/blog" },
};

export default function BlogIndex() {
  return (
    <div>
      <JsonLd data={breadcrumbs(["Blog", "/blog"])} />
      <h1 className="font-serif text-[40px] font-medium leading-[1.08] tracking-tight md:text-[52px]">Guides</h1>
      <p className="mt-5 text-[18px] leading-relaxed text-muted">Short, practical reads on getting more out of every game you play.</p>
      <ul className="mt-10 space-y-3">
        {BLOG_POSTS.map((p) => (
          <li key={p.slug}>
            <Link href={`/blog/${p.slug}`} className="glass block rounded-[22px] px-6 py-5 transition-colors hover:border-accent">
              <h2 className="font-serif text-[24px] font-medium tracking-tight">{p.title}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{p.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
