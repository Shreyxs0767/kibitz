import type { Metadata } from "next";
import { ReviewApp } from "@/components/review/ReviewApp";

export const metadata: Metadata = {
  title: "Free Chess Game Review – Stockfish 19, No Daily Limit – Kibitz",
  description: "Review unlimited chess games for free. Paste a PGN or import from Chess.com or Lichess; Stockfish 19 finds every blunder and Kibby explains it.",
  alternates: { canonical: "/review" },
};

export default function ReviewPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-1">
      <ReviewApp />
    </div>
  );
}
