import type { Metadata } from "next";
import { ArrowRight, BookOpen, Calculator, Clock, Search, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { ReviewCta } from "@/components/content/Article";
import { toneVar, type Tone } from "@/components/ui/FeatureIcon";
import { breadcrumbs, JsonLd } from "@/components/JsonLd";
import { BLOG_POSTS } from "@/lib/content/blog";

export const metadata: Metadata = {
  title: "Chess Improvement Guides – Kibitz Blog",
  description: "Short, practical guides on reviewing your chess games, understanding blunders and mistakes, and what accuracy really measures.",
  alternates: { canonical: "/blog" },
};

// Each guide gets its own colour and icon; new guides fall back to a book
const LOOK: Record<string, [LucideIcon, Tone]> = {
  "how-to-analyze-chess-games-for-free": [Search, "green"],
  "blunder-vs-mistake-vs-inaccuracy": [BookOpen, "red"],
  "how-is-chess-accuracy-calculated": [Calculator, "blue"],
};

/** About 220 words a minute, rounded up. */
function minutes(p: (typeof BLOG_POSTS)[number]) {
  const text = [p.intro, ...p.sections.flatMap((s) => [s.h2, ...(s.paragraphs ?? []), ...(s.steps ?? []), ...(s.bullets ?? [])])].join(" ");
  return Math.max(1, Math.ceil(text.split(/\s+/).length / 220));
}

export default function BlogIndex() {
  return (
    <div>
      <JsonLd data={breadcrumbs(["Blog", "/blog"])} />
      <h1 className="page-title">Guides</h1>
      <p className="mt-5 text-[18px] leading-relaxed text-muted">Short, practical reads on getting more out of every game you play.</p>
      <ul className="mt-10 space-y-3.5">
        {BLOG_POSTS.map((p) => {
          const [Icon, tone] = LOOK[p.slug] ?? [BookOpen, "violet"];
          return (
            <li key={p.slug}>
              <Link
                href={`/blog/${p.slug}`}
                style={toneVar(tone)}
                className="tinted group flex gap-5 rounded-[22px] border border-line px-6 py-5 transition-colors hover:border-[color-mix(in_srgb,var(--tone)_45%,transparent)]"
              >
                <span className="icon-chip !h-12 !w-12 shrink-0 !rounded-2xl" aria-hidden>
                  <Icon size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-faint">
                    <Clock size={13} /> {minutes(p)} min read
                  </span>
                  <h2 className="mt-1 font-serif text-[24px] font-medium leading-snug tracking-tight">{p.title}</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{p.description}</p>
                  <span className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold text-[var(--tone)] [background:color-mix(in_srgb,var(--tone)_15%,transparent)] group-hover:[background:color-mix(in_srgb,var(--tone)_24%,transparent)]">
                    Read the guide <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <ReviewCta />
    </div>
  );
}
