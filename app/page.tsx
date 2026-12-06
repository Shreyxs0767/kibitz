import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

export const metadata: Metadata = {
  title: "Kibitz — every chess move, explained. Free forever.",
};

export default function Home() {
  return <Landing />;
}
