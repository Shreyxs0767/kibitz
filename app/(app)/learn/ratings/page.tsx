import type { Metadata } from "next";
import { RatingConverter } from "@/components/learn/RatingConverter";

export const metadata: Metadata = { title: "Rating converter · Kibitz" };

export default function RatingsPage() {
  return <RatingConverter />;
}
