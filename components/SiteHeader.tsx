import Link from "next/link";
import { Wordmark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-glass backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between px-4 md:px-6">
        <Link href="/" className="pressable rounded-md" aria-label="Kibitz home">
          <Wordmark />
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link
            href="/review"
            className="pressable rounded-full bg-accent-soft px-3.5 py-1.5 font-medium text-accent hover:brightness-110"
          >
            Review a game
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
