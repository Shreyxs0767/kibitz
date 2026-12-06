import { redirect } from "next/navigation";

// The 3D landing page comes in redesign step 2. Until then, / opens the Home dashboard.
export default function Home() {
  redirect("/home");
}
