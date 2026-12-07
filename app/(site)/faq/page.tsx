import type { Metadata } from "next";
import { FaqList, ReviewCta } from "@/components/content/Article";
import { breadcrumbs, faqPage, JsonLd } from "@/components/JsonLd";
import { FAQ } from "@/lib/content/faq";

export const metadata: Metadata = {
  title: "FAQ – Free Chess Game Review Questions Answered – Kibitz",
  description: "How Kibitz reviews chess games for free: PGN, accuracy, Chess.com and Lichess imports, privacy, phones, and why there is no daily limit.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  return (
    <article>
      <JsonLd data={breadcrumbs(["FAQ", "/faq"])} />
      <JsonLd data={faqPage(FAQ)} />
      <h1 className="font-serif text-[40px] font-medium leading-[1.08] tracking-tight md:text-[52px]">Frequently asked questions</h1>
      <p className="mt-5 text-[18px] leading-relaxed text-muted">Everything people ask about reviewing chess games on Kibitz.</p>
      <FaqList faq={FAQ} title="Questions and answers" />
      <ReviewCta />
    </article>
  );
}
