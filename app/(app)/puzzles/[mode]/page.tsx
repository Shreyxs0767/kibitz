import type { Metadata } from "next";
import { Suspense } from "react";
import { PuzzleTrainer } from "@/components/puzzles/PuzzleTrainer";
import { THEMES } from "@/lib/puzzles/lichess";

export const metadata: Metadata = { title: "Puzzles · Kibitz" };

// Every mode is known up front, so each page can be prerendered
export function generateStaticParams() {
  return ["daily", "mistakes", "dash", "smart", "smart-dash", ...THEMES.map((t) => t.id)].map((mode) => ({ mode }));
}

async function Trainer({ params }: { params: PageProps<"/puzzles/[mode]">["params"] }) {
  const { mode } = await params;
  return <PuzzleTrainer mode={mode} />;
}

export default function PuzzleModePage({ params }: PageProps<"/puzzles/[mode]">) {
  return (
    <Suspense fallback={<div className="skeleton mx-auto aspect-square w-full max-w-[560px] rounded-[18px]" />}>
      <Trainer params={params} />
    </Suspense>
  );
}
