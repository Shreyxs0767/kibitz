import type { Metadata } from "next";
import { Glossary } from "@/components/learn/Glossary";

export const metadata: Metadata = {
  title: "Chess Glossary: Every Chess Term Explained – Kibitz",
  description: "Plain-English definitions of chess terms, from fork and pin to zugzwang, with puzzles to practise each idea.",
  alternates: { canonical: "/learn/glossary" },
};

export default function GlossaryPage() {
  return <Glossary />;
}
