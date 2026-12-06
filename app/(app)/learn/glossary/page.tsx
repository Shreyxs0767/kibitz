import type { Metadata } from "next";
import { Glossary } from "@/components/learn/Glossary";

export const metadata: Metadata = { title: "Chess glossary · Kibitz" };

export default function GlossaryPage() {
  return <Glossary />;
}
