import type { Metadata } from "next";
import { Classics } from "@/components/learn/Classics";

export const metadata: Metadata = {
  title: "Classic Chess Games, Explained Move by Move – Kibitz",
  description: "Replay famous chess games from Morphy to modern masters, with every move graded by Stockfish and explained in plain English.",
  alternates: { canonical: "/learn/classics" },
};

export default function ClassicsPage() {
  return <Classics />;
}
