import { redirect } from "next/navigation";

// The landing page comes in Phase 4. Until then, the home page opens the review tool.
export default function Home() {
  redirect("/review");
}
