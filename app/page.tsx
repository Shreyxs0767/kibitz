import type { Metadata } from "next";
import { faqPage, JsonLd, SITE_GRAPH } from "@/components/JsonLd";
import { Landing } from "@/components/landing/Landing";
import { FAQ } from "@/lib/content/faq";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <>
      <JsonLd data={SITE_GRAPH} />
      <JsonLd data={faqPage(FAQ)} />
      <Landing />
    </>
  );
}
