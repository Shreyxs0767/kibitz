import type { Metadata } from "next";
import { Classics } from "@/components/learn/Classics";

export const metadata: Metadata = { title: "Classic games · Kibitz" };

export default function ClassicsPage() {
  return <Classics />;
}
