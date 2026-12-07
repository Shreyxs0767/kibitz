import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FaqList, ReviewCta, Sections } from "@/components/content/Article";
import { AccuracyCalculator } from "@/components/content/AccuracyCalculator";
import { breadcrumbs, faqPage, JsonLd } from "@/components/JsonLd";
import { SEO_PAGES } from "@/lib/content/seo";

export function generateStaticParams() {
  return SEO_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = SEO_PAGES.find((p) => p.slug === slug);
  if (!page) return {};
  return {
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: `/${page.slug}` },
    openGraph: { title: page.title, description: page.description, url: `/${page.slug}` },
  };
}

async function SeoLandingPageBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = SEO_PAGES.find((p) => p.slug === slug);
  if (!page) notFound();
  return (
    <article>
      <JsonLd data={breadcrumbs([page.h1, `/${page.slug}`])} />
      <JsonLd data={faqPage(page.faq)} />
      <h1 className="font-serif text-[40px] font-medium leading-[1.08] tracking-tight md:text-[52px]">{page.h1}</h1>
      <p className="mt-5 text-[18px] leading-relaxed text-muted">{page.intro}</p>
      {page.tool === "accuracy" && <AccuracyCalculator />}
      <Sections sections={page.sections} />
      <ReviewCta />
      <FaqList faq={page.faq} />
    </article>
  );
}

// Reading the URL inside Suspense keeps navigation to this page instant (same as /puzzles/[mode]).
export default function SeoLandingPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense>
      <SeoLandingPageBody params={params} />
    </Suspense>
  );
}
