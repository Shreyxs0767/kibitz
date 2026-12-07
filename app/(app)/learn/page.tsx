import type { Metadata } from "next";
import { LearnHub } from "@/components/learn/LearnHub";

export const metadata: Metadata = {
  title: "Learn Chess Free: Openings, Classic Games & Glossary – Kibitz",
  description: "Free chess lessons: explore openings with real game statistics, replay classic games with explanations, look up chess terms and convert ratings.",
  alternates: { canonical: "/learn" },
};

export default function LearnPage() {
  return <LearnHub />;
}
