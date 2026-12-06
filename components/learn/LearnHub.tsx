"use client";

import { ArrowRight, ArrowsLeftRight, BookOpen, Crown, Notebook } from "@phosphor-icons/react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { GLOSSARY } from "@/lib/learn/glossary";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { SpotlightCard } from "@/components/ui/SpotlightCard";

const rise = (i: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, duration: 0.5, ease: [0.23, 1, 0.32, 1] as const },
});

// Italian Game after 3.Bc4, and the Immortal Game's final position
const ITALIAN = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3";
const IMMORTAL = "r1bk3r/p2pBpNp/n4n2/1p1NP2P/6P1/3P4/P1P1K3/q5b1 b - - 1 23";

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
          <SpotlightCard href="/learn/openings" tilt className="flex h-full flex-col gap-6 p-6 sm:flex-row lg:flex-col">
            <div className="flex-1">
              <FeatureIcon icon={BookOpen} tone="blue" />
              <h2 className="mt-4 font-serif text-[30px] font-medium leading-tight">Openings explorer</h2>
              <p className="mt-1.5 max-w-[42ch] text-[14px] leading-relaxed text-muted">
                Millions of master games. Play any move and see how often it&apos;s chosen, how it scores, and the best games that followed.
              </p>
              <Go>Explore openings</Go>
            </div>
            <div className="board-3d-stage mx-auto w-full max-w-[340px] sm:w-[44%] lg:w-full">
              <div className="board-3d">
                <MiniBoard fen={ITALIAN} lastMove={{ from: "f1", to: "c4" }} />
              </div>
            </div>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(2)}>
          <SpotlightCard href="/learn/classics" tilt className="flex h-full items-center gap-5 p-6">
            <div className="min-w-0 flex-1">
              <FeatureIcon icon={Crown} tone="violet" />
              <h2 className="mt-4 font-serif text-[25px] font-medium leading-tight">Classic games</h2>
              <p className="mt-1 text-[14px] leading-relaxed text-muted">The Immortal, the Game of the Century, Deep Blue and more, with a full review.</p>
              <Go>Browse games</Go>
            </div>
            <div className="board-3d-stage hidden w-[38%] max-w-[170px] shrink-0 sm:block">
              <div className="board-3d">
                <MiniBoard fen={IMMORTAL} lastMove={{ from: "d6", to: "e7" }} />
              </div>
            </div>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(3)}>
          <SpotlightCard href="/learn/ratings" tilt className="relative flex h-full flex-col overflow-hidden p-6">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgb(241_205_118/0.26),transparent_70%)]" />
            <FeatureIcon icon={ArrowsLeftRight} tone="teal" />
            <h2 className="mt-4 font-serif text-[25px] font-medium leading-tight">Rating converter</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">Chess.com, Lichess and FIDE side by side.</p>
            <div className="mt-4 flex items-center gap-3 font-mono text-[15px]">
              <span className="rounded-lg bg-surface-2 px-2.5 py-1.5">1200</span>
              <ArrowRight size={14} className="text-faint" />
              <span className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-[#f1cd76]">≈1650</span>
            </div>
            <Go>Convert a rating</Go>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(4)} className="lg:col-span-2">
          <SpotlightCard href="/learn/glossary" className="flex h-full flex-wrap items-center gap-5 p-6">
            <FeatureIcon icon={Notebook} tone="orange" />
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-[25px] font-medium leading-tight">Chess glossary</h2>
              <p className="mt-1 text-[14px] leading-relaxed text-muted">
                {GLOSSARY.length} chess words in plain English, from en passant to zugzwang, with puzzles to practise each tactic.
              </p>
            </div>
            <div className="hidden gap-2 md:flex">
              {["Fork", "Pin", "Zugzwang"].map((w) => (
                <span key={w} className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-[13px] text-muted">{w}</span>
              ))}
            </div>
            <ArrowRight size={18} weight="bold" className="text-[#f1cd76]" />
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
