import { ArrowRight, Horse, MagnifyingGlass, PuzzlePiece } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { DemoBoard } from "@/components/review/DemoBoard";

export const metadata: Metadata = { title: "Home · Kibitz" };

const card =
  "group relative overflow-hidden rounded-[28px] border border-line bg-surface p-6 shadow-[var(--shadow)] transition-[transform,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-1 hover:border-line-strong";

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-[1180px] space-y-8 py-2 md:py-6">
      <header className="rise-in space-y-3">
        <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-accent">Free · Unlimited · Private</p>
        <h1 className="max-w-[18ch] font-serif text-4xl font-medium leading-[1.05] tracking-tight md:text-[56px]">
          Find out what really happened in your game.
        </h1>
        <p className="max-w-[56ch] text-[16px] leading-relaxed text-muted">
          Stockfish 19 checks every move on your own device and Kibby explains each one in plain English. No account,
          no daily limit.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr] lg:grid-rows-2">
        <Link href="/review" className={`${card} rise-in lg:row-span-2`} style={{ animationDelay: "80ms" }}>
          <div className="flex h-full flex-col gap-6 sm:flex-row lg:flex-col xl:flex-row">
            <div className="flex flex-1 flex-col">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary-soft text-primary">
                <MagnifyingGlass size={22} weight="bold" />
              </span>
              <h2 className="mt-5 font-serif text-[30px] font-medium leading-tight tracking-tight">Review a game</h2>
              <p className="mt-2 max-w-[34ch] text-[15px] leading-relaxed text-muted">
                Bring it from Chess.com, Lichess or a PGN. Brilliant moves, blunders, accuracy and the turning point.
              </p>
              <span className="mt-auto inline-flex items-center gap-2 pt-6 text-[15px] font-semibold text-primary">
                Start a review
                <ArrowRight size={18} weight="bold" className="transition-transform duration-200 group-hover:translate-x-1" />
              </span>
            </div>
            <div className="pointer-events-none mx-auto w-full max-w-[300px] shrink-0 pb-4 pl-4 sm:max-w-[260px] lg:max-w-[300px] xl:max-w-[280px]">
              <DemoBoard />
            </div>
          </div>
        </Link>

        <Link href="/play" className={`${card} rise-in`} style={{ animationDelay: "140ms" }}>
          <SmallCard icon={<Horse size={22} weight="bold" />} title="Play the computer" body="Pick a level, play, then review it in one click." />
        </Link>
        <Link href="/puzzles" className={`${card} rise-in`} style={{ animationDelay: "200ms" }}>
          <SmallCard icon={<PuzzlePiece size={22} weight="bold" />} title="Puzzles from your mistakes" body="Solve the positions where your games turned." />
        </Link>
      </div>
    </div>
  );
}

function SmallCard({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent">{icon}</span>
        <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-faint">Soon</span>
      </div>
      <h2 className="mt-5 font-serif text-[24px] font-medium leading-tight tracking-tight">{title}</h2>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{body}</p>
    </div>
  );
}
