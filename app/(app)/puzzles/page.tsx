import type { Metadata } from "next";
import { PuzzlesHome } from "@/components/puzzles/PuzzlesHome";

export const metadata: Metadata = { title: "Puzzles · Kibitz" };

export default function PuzzlesPage() {
  return <PuzzlesHome />;
}
