import type { Metadata } from "next";
import { HomeDashboard } from "@/components/home/HomeDashboard";

export const metadata: Metadata = { title: "Kibitz — every chess move, explained. Free forever." };

export default function HomePage() {
  return <HomeDashboard />;
}
