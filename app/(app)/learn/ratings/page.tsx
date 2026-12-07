import type { Metadata } from "next";
import { RatingConverter } from "@/components/learn/RatingConverter";

export const metadata: Metadata = {
  title: "Chess Rating Converter: Chess.com, Lichess & FIDE – Kibitz",
  description: "Convert chess ratings between Chess.com, Lichess and FIDE, and see roughly where your rating stands.",
  alternates: { canonical: "/learn/ratings" },
};

export default function RatingsPage() {
  return <RatingConverter />;
}
