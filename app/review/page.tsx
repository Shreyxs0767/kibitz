import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { ReviewApp } from "@/components/review/ReviewApp";

export const metadata: Metadata = {
  title: "Review a game · Kibitz",
};

export default function ReviewPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[1400px] flex-1 px-4 py-5 md:px-6 md:py-6">
        <ReviewApp />
      </main>
    </>
  );
}
