import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { ReviewCta, Sections } from "@/components/content/Article";
import { breadcrumbs, JsonLd } from "@/components/JsonLd";
import { BLOG_POSTS } from "@/lib/content/blog";
import { SITE_URL } from "@/lib/site";

export function generateStaticParams() {
  return BLOG_POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) return {};
  return {
    title: `${post.title} – Kibitz`,
    description: post.description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: "article", title: post.title, description: post.description, url: `/blog/${post.slug}`, publishedTime: post.date },
  };
}

async function BlogPostPageBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) notFound();
  const path = `/blog/${post.slug}`;
  return (
    <article>
      <JsonLd data={breadcrumbs(["Blog", "/blog"], [post.title, path])} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: post.title,
          description: post.description,
          datePublished: post.date,
          mainEntityOfPage: `${SITE_URL}${path}`,
          author: { "@type": "Organization", name: "Kibitz" },
          publisher: { "@type": "Organization", name: "Kibitz", logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.svg` } },
        }}
      />
      <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-faint">
        <time dateTime={post.date}>{new Date(post.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time>
      </p>
      <h1 className="mt-3 font-serif text-[40px] font-medium leading-[1.08] tracking-tight md:text-[52px]">{post.title}</h1>
      <p className="mt-5 text-[18px] leading-relaxed text-muted">{post.intro}</p>
      {post.board && (
        <figure className="mx-auto mt-10 max-w-[360px]">
          <MiniBoard fen={post.board.fen} />
          <figcaption className="mt-3 text-center text-[13.5px] leading-relaxed text-faint">{post.board.caption}</figcaption>
        </figure>
      )}
      <Sections sections={post.sections} />
      <ReviewCta />
    </article>
  );
}

// Reading the URL inside Suspense keeps navigation to this page instant (same as /puzzles/[mode]).
export default function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense>
      <BlogPostPageBody params={params} />
    </Suspense>
  );
}
