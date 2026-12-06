import type { Metadata } from "next";
import { OpeningsExplorer } from "@/components/learn/OpeningsExplorer";

export const metadata: Metadata = { title: "Openings explorer · Kibitz" };

export default function OpeningsPage() {
  return <OpeningsExplorer />;
}
