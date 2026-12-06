import type { Metadata } from "next";
import { ComingSoon } from "@/components/shell/ComingSoon";

export const metadata: Metadata = { title: "Play · Kibitz" };

export default function PlayPage() {
  return (
    <ComingSoon
      eyebrow="Coming soon"
      title="Play the computer, then review it."
      body="Pick a Stockfish level from beginner to master, play a full game right here, and open the review with one click when it ends."
    />
  );
}
