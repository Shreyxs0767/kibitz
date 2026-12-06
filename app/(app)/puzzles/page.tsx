import type { Metadata } from "next";
import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata: Metadata = { title: "Puzzles · Kibitz" };

export default function PuzzlesPage() {
  return (
    <ComingSoon
      eyebrow="Coming soon"
      title="Puzzles built from your own mistakes."
      body="Every blunder and missed win from your reviews turns into a position to solve, so the same mistake stops costing you games."
    />
  );
}
