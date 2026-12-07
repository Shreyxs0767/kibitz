import type { Metadata } from "next";
import { Suspense } from "react";
import { PuzzleTrainer } from "@/components/puzzles/PuzzleTrainer";
import { THEMES } from "@/lib/puzzles/lichess";

export async function generateMetadata({ params }: PageProps<"/puzzles/[mode]">): Promise<Metadata> {
  const { mode } = await params;
  const theme = THEMES.find((t) => t.id === mode);
  const name = theme ? `${theme.name} puzzles` : mode === "daily" ? "Daily chess puzzle" : mode.includes("dash") ? "Puzzle Dash" : "Chess puzzles";
  return {
    title: `${name} – Free Chess Puzzles – Kibitz`,
    description: theme ? `Free ${theme.name.toLowerCase()} chess puzzles: ${theme.blurb} Puzzles adapt to your rating.` : "Free chess puzzles from real games, matched to your rating.",
    alternates: { canonical: `/puzzles/${mode}` },
    // My mistakes is personal; the smart modes depend on your own history
    ...(["mistakes", "smart", "smart-dash"].includes(mode) && { robots: { index: false, follow: true } }),
  };
}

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
