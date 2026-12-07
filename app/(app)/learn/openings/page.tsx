import type { Metadata } from "next";
import { OpeningsExplorer } from "@/components/learn/OpeningsExplorer";

export const metadata: Metadata = {
  title: "Chess Openings Explorer – Kibitz",
  description: "Explore chess openings move by move with win, draw and loss statistics from real games, and learn the names of every line.",
  alternates: { canonical: "/learn/openings" },
};

export default function OpeningsPage() {
  return <OpeningsExplorer />;
}
