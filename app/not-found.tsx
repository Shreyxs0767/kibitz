import Link from "next/link";
import { Coach } from "@/components/review/Coach";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[520px] flex-col items-center justify-center px-6 text-center">
      <Coach mood="shocked" size={96} />
      <p className="mt-6 font-mono text-[13px] font-semibold uppercase tracking-[0.12em] text-faint">404 · empty square</p>
      <h1 className="mt-2 font-serif text-[38px] font-medium leading-tight tracking-tight">Kibby looked everywhere</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-muted">
        This page isn&apos;t on the board. Maybe it was captured. Let&apos;s get you back to something useful.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-2">
        <Link href="/" className="btn btn-gold h-12 px-6 text-[15px]">
          Review a game
        </Link>
        <Link href="/puzzles" className="btn btn-ghost h-12 px-5 text-[15px]">
          Solve a puzzle
        </Link>
      </div>
    </main>
  );
}
