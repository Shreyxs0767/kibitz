import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

export const metadata: Metadata = {
  title: "Kibitz · Every chess move, explained, free",
};

export default function Home() {
  return <Landing />;
}
