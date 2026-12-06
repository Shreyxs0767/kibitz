import { AppShell } from "@/components/shell/AppShell";

/** Every app page (Home, Review, Play, Puzzles) sits inside the sidebar frame. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
