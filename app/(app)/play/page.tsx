import type { Metadata } from "next";
import { Suspense } from "react";
import { PlayApp } from "@/components/play/PlayApp";

export const metadata: Metadata = {
  title: "Play Chess Against Free Bots – Kibitz",
  description: "Play chess against 17 free bots, from beginner to full engine strength, or pass and play with a friend. Review every game in one click.",
  alternates: { canonical: "/play" },
};

// ?bot= is request data, so it streams in; the static picker shows meanwhile
async function WithBot({ searchParams }: { searchParams: PageProps<"/play">["searchParams"] }) {
  const { bot } = await searchParams;
  return <PlayApp initialBot={typeof bot === "string" ? bot : undefined} />;
}

export default function PlayPage({ searchParams }: PageProps<"/play">) {
  return (
    <Suspense fallback={<PlayApp />}>
      <WithBot searchParams={searchParams} />
    </Suspense>
  );
}
