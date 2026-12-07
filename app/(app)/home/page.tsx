import type { Metadata } from "next";
import { HomeDashboard } from "@/components/home/HomeDashboard";

export const metadata: Metadata = {
  title: "Home – Kibitz Chess",
  alternates: { canonical: "/home" },
  robots: { index: false, follow: true },
};

export default function HomePage() {
  return <HomeDashboard />;
}
