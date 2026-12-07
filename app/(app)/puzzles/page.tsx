import type { Metadata } from "next";
import { PuzzlesHome } from "@/components/puzzles/PuzzlesHome";

export const metadata: Metadata = {
  title: "Free Chess Puzzles by Theme – Kibitz",
  description: "Solve free chess puzzles by theme: forks, pins, mates in two, endgames and more. Puzzles match your rating, and your own mistakes become puzzles too.",
  alternates: { canonical: "/puzzles" },
};

export default function PuzzlesPage() {
  return <PuzzlesHome />;
}
