import type { Metadata } from "next";
import { LearnHub } from "@/components/learn/LearnHub";

export const metadata: Metadata = { title: "Learn · Kibitz" };

export default function LearnPage() {
  return <LearnHub />;
}
