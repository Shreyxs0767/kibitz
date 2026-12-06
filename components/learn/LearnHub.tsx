"use client";

import { ArrowRight, ArrowsLeftRight, BookOpen, Crown, Notebook } from "@phosphor-icons/react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { GLOSSARY } from "@/lib/learn/glossary";
import { convertRating, POOLS, type Pool } from "@/lib/learn/ratings";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { SpotlightCard } from "@/components/ui/SpotlightCard";

const rise = (i: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, duration: 0.5, ease: [0.23, 1, 0.32, 1] as const },
});

// Italian Game after 3.Bc4, and the final positions of three classics
const ITALIAN = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3";
const ITALIAN_MOVES = ["1.e4", "e5", "2.Nf3", "Nc6", "3.Bc4"];
const IMMORTAL = "r1bk3r/p2pBpNp/n4n2/1p1NP2P/6P1/3P4/P1P1K3/q5b1 b - - 1 23";
const CLASSIC_DECK = [
  "1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17",
  "1Q6/5pk1/2p3p1/1p2N2p/1b5P/1bn5/2r3P1/2K5 w - - 16 42",
  IMMORTAL,
];
// What a 1200 Chess.com blitz player is elsewhere, from the converter's own table
const RATING_FROM = 1200;
const RATING_PATH: Pool[] = ["ccBlitz", "liBlitz", "fide"];
const WORD_CARDS = ["Fork", "Pin", "Zugzwang"].map((w) => GLOSSARY.find((g) => g.term === w)!);

/** The Learn landing page: openings, classic games and the rating converter. */
export function LearnHub() {
  return (
    <div className="w-full space-y-8 pb-10">
      <motion.div {...rise(0)}>
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f1cd76]">Learn</p>
        <h1 className="mt-2 font-serif text-[42px] font-medium leading-[1.04] tracking-tight md:text-[52px]">
          Study like the <em className="text-[#f1cd76]">masters</em>.
        </h1>
        <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-muted">
          See what grandmasters play in any position, replay the most famous games ever, look up any chess word, and find out what your rating means elsewhere.
        </p>
      </motion.div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <motion.div {...rise(1)} className="lg:row-span-2">
          <SpotlightCard href="/learn/openings" tilt className="group flex h-full flex-col gap-6 p-6 sm:flex-row lg:flex-col">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(60%_60%_at_50%_80%,rgb(120_170_255/0.14),transparent)]" />
            <div className="relative flex-1">
              <FeatureIcon icon={BookOpen} tone="blue" />
              <h2 className="mt-4 font-serif text-[30px] font-medium leading-tight">Openings explorer</h2>
              <p className="mt-1.5 max-w-[42ch] text-[14px] leading-relaxed text-muted">
                Millions of master games. Play any move and see how often it&apos;s chosen, how it scores, and the best games that followed.
              </p>
              <ol aria-label="Italian Game" className="mt-4 flex flex-wrap items-center gap-1.5 font-mono text-[13px]">
                {ITALIAN_MOVES.map((m, i) => (
                  <li
                    key={m}
                    className={`rounded-lg px-2 py-1 ${i === ITALIAN_MOVES.length - 1 ? "bg-[rgb(241_205_118/0.16)] font-semibold text-[#f1cd76] shadow-[inset_0_0_0_1px_rgb(241_205_118/0.3)]" : "bg-surface-2 text-muted"}`}
                  >
                    {m}
                  </li>
                ))}
                <li className="ml-1 font-sans text-[12.5px] text-faint">The Italian Game</li>
              </ol>
              <Go>Explore openings</Go>
            </div>
            <div className="board-3d-stage relative mx-auto mt-auto w-full max-w-[400px] sm:w-[44%] lg:w-full">
              <div className="board-3d transition-transform duration-500 group-hover:-translate-y-1">
                <MiniBoard fen={ITALIAN} lastMove={{ from: "f1", to: "c4" }} />
              </div>
            </div>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(2)}>
          <SpotlightCard href="/learn/classics" tilt className="group flex h-full items-center gap-5 p-6">
            <div className="min-w-0 flex-1">
              <FeatureIcon icon={Crown} tone="violet" />
              <h2 className="mt-4 font-serif text-[25px] font-medium leading-tight">Classic games</h2>
              <p className="mt-1 text-[14px] leading-relaxed text-muted">The Immortal, the Game of the Century, Deep Blue and more, with a full review.</p>
              <Go>Browse games</Go>
            </div>
            {/* Three famous final positions, stacked like cards, that fan out on hover */}
            <div className="relative hidden h-[150px] w-[150px] shrink-0 [perspective:900px] sm:block" aria-hidden>
              {CLASSIC_DECK.map((fen, i) => (
                <div
                  key={fen}
                  className="absolute inset-0 rounded-[10px] shadow-[0_18px_30px_-12px_rgb(0_0_0/0.7)] transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] [transform:rotateX(16deg)_rotateZ(var(--r))_translateZ(var(--z))] group-hover:[transform:rotateX(16deg)_rotateZ(var(--rh))_translateX(var(--x))_translateZ(var(--z))]"
                  style={
                    {
                      "--r": `${(i - 1) * 5}deg`,
                      "--rh": `${(i - 1) * 12}deg`,
                      "--x": `${(i - 1) * 26}px`,
                      "--z": `${i * 12}px`,
                    } as React.CSSProperties
                  }
                >
                  <MiniBoard fen={fen} lastMove={i === 2 ? { from: "d6", to: "e7" } : null} />
                </div>
              ))}
            </div>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(3)}>
          <SpotlightCard href="/learn/ratings" tilt className="relative flex h-full flex-col overflow-hidden p-6">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgb(241_205_118/0.26),transparent_70%)]" />
            <FeatureIcon icon={ArrowsLeftRight} tone="teal" />
            <h2 className="mt-4 font-serif text-[25px] font-medium leading-tight">Rating converter</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">Chess.com, Lichess and FIDE side by side.</p>
            <div className="mt-4 space-y-2">
              {RATING_PATH.map((pool, i) => {
                const value = i === 0 ? RATING_FROM : convertRating(RATING_FROM, RATING_PATH[0], pool);
                if (value == null) return null;
                return (
                  <div key={pool} className="flex items-center gap-3">
                    <span className="w-[112px] shrink-0 truncate text-[12.5px] text-muted">{POOLS.find((p) => p.id === pool)!.name}</span>
                    <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <motion.span
                        className="absolute inset-y-0 left-0 rounded-full"
                        style={{ background: i === 0 ? "var(--muted)" : "linear-gradient(90deg,#c9922f,#f1cd76)" }}
                        initial={{ width: 0 }}
                        animate={{ width: `${((value - 400) / 2000) * 100}%` }}
                        transition={{ delay: 0.4 + i * 0.12, duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
                      />
                    </span>
                    <span className={`w-[52px] shrink-0 text-right font-mono text-[14px] font-semibold tabular-nums ${i ? "text-[#f1cd76]" : ""}`}>
                      {i ? "≈" : ""}
                      {value}
                    </span>
                  </div>
                );
              })}
            </div>
            <Go>Convert a rating</Go>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(4)} className="lg:col-span-2">
          <SpotlightCard href="/learn/glossary" className="group flex h-full flex-wrap items-center gap-5 p-6">
            <FeatureIcon icon={Notebook} tone="orange" />
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-[25px] font-medium leading-tight">Chess glossary</h2>
              <p className="mt-1 text-[14px] leading-relaxed text-muted">
                {GLOSSARY.length} chess words in plain English, from en passant to zugzwang, with puzzles to practise each tactic.
              </p>
            </div>
            {/* Three word cards that straighten up on hover */}
            <div className="hidden items-center md:flex" aria-hidden>
              {WORD_CARDS.map((g, i) => (
                <span
                  key={g.term}
                  className="-ml-3 w-[150px] rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5 shadow-[inset_0_1px_0_var(--highlight),0_14px_24px_-14px_rgb(0_0_0/0.8)] transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] first:ml-0 [transform:rotate(var(--r))_translateY(var(--y))] group-hover:[transform:rotate(0deg)_translateY(0)]"
                  style={{ "--r": `${(i - 1) * 4}deg`, "--y": `${i === 1 ? -4 : 2}px`, zIndex: i === 1 ? 1 : 0 } as React.CSSProperties}
                >
                  <span className="block font-serif text-[17px] font-medium text-[#f1cd76]">{g.term}</span>
                  <span className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-muted">{g.text}</span>
                </span>
              ))}
            </div>
            <ArrowRight size={18} weight="bold" className="text-[#f1cd76] transition-transform duration-200 group-hover:translate-x-1" />
          </SpotlightCard>
        </motion.div>
      </div>
    </div>
  );
}


function Go({ children }: { children: ReactNode }) {
  return (
    <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#f1cd76]">
      {children} <ArrowRight size={15} weight="bold" />
    </span>
  );
}
