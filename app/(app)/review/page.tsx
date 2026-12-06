import type { Metadata } from "next";
import { ReviewApp } from "@/components/review/ReviewApp";

export const metadata: Metadata = {
  title: "Review a game · Kibitz",
};

export default function ReviewPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-1">
      <ReviewApp />
    </div>
  );
}
