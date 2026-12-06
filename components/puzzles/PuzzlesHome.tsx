"use client";

import {
  ArrowRight,
  Brain,
  CalendarStar,
  Crown,
  Fire,
  Lightning,
  PuzzlePiece,
  Shuffle,
  Sword,
  Target,
  Trophy,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { useMistakes, useStats } from "@/lib/profile";
import { fetchDaily, THEMES, type Puzzle } from "@/lib/puzzles/lichess";

const ICONS: Record<string, ReactNode> = {
  mateIn1: <Crown size={20} weight="duotone" />,
  mateIn2: <Crown size={20} weight="duotone" />,
  backRankMate: <Crown size={20} weight="duotone" />,
  fork: <Sword size={20} weight="duotone" />,
  pin: <Target size={20} weight="duotone" />,
  skewer: <Target size={20} weight="duotone" />,
  sacrifice: <Fire size={20} weight="duotone" />,
  mix: <Shuffle size={20} weight="duotone" />,
};

const rise = (i: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.05, duration: 0.5, ease: [0.23, 1, 0.32, 1] as const },
});

export function PuzzlesHome() {
  const stats = useStats();
  const mistakes = useMistakes();
  const open = mistakes.filter((m) => !m.solved).length;
  const [daily, setDaily] = useState<Puzzle | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchDaily(ac.signal).then(setDaily, () => {});
    return () => ac.abort();
  }, []);

  return (
    <div className="w-full space-y-8 pb-10">
      {/* Header */}
      <motion.div {...rise(0)} className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f1cd76]">Puzzles</p>
          <h1 className="mt-2 font-serif text-[42px] font-medium leading-[1.04] tracking-tight md:text-[52px]">
            Train the <em className="text-[#f1cd76]">eye</em>.
          </h1>
          <p className="mt-3 max-w-[50ch] text-[15px] leading-relaxed text-muted">
            Thousands of real-game puzzles by theme, a daily challenge, a timed dash, and the mistakes from your own games.
          </p>
        </div>
        <div className="flex gap-2">
          <Stat icon={<Brain size={16} weight="fill" />} label="Rating" value={stats.puzzleRating} tone="#f1cd76" />
          <Stat icon={<Fire size={16} weight="fill" />} label="Streak" value={stats.streak} tone="#f0a07a" />
          <Stat icon={<Trophy size={16} weight="fill" />} label="Solved" value={stats.puzzlesSolved} tone="var(--l-best)" />
        </div>
      </motion.div>

      {/* Modes */}
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr_1fr]">
        <motion.div {...rise(1)} className="lg:row-span-2">
          <SpotlightCard href="/puzzles/daily" tilt className="flex h-full flex-col p-6 sm:flex-row lg:flex-col">
            <div className="flex-1">
              <Chip icon={<CalendarStar size={20} weight="duotone" />} />
              <h2 className="mt-4 font-serif text-[28px] font-medium leading-tight">Daily puzzle</h2>
              <p className="mt-1 text-[14px] text-muted">
                {daily?.rating ? `Rated ${daily.rating} · ${new Date().toLocaleDateString(undefined, { weekday: "long" })}` : "A fresh one every day."}
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#f1cd76]">
                Solve today&apos;s <ArrowRight size={15} weight="bold" />
              </span>
            </div>
            <div className="board-3d-stage mx-auto mt-6 w-full max-w-[300px] sm:mt-0 sm:w-[46%] lg:mt-6 lg:w-full">
              {daily ? (
                <div className="board-3d">
                  <MiniBoard fen={daily.fenBefore} flipped={daily.fenBefore.split(" ")[1] === "w"} />
                </div>
              ) : (
                <div className="skeleton aspect-square w-full rounded-[10px]" />
              )}
            </div>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(2)}>
          <SpotlightCard href="/puzzles/mistakes" tilt className="flex h-full flex-col p-6">
            <Chip icon={<PuzzlePiece size={20} weight="duotone" />} tone="var(--l-blunder)" />
            <h2 className="mt-4 font-serif text-[24px] font-medium">Your mistakes</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">
              {open ? `${open} position${open === 1 ? "" : "s"} from your reviews, waiting for a second chance.` : "Review a game and its mistakes land here."}
            </p>
            <span className="mt-auto pt-4 font-mono text-[34px] font-semibold leading-none text-[var(--l-blunder)]">{open}</span>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(3)}>
          <SpotlightCard href="/puzzles/dash" tilt className="relative flex h-full flex-col overflow-hidden p-6">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgb(241_205_118/0.3),transparent_70%)]" />
            <Chip icon={<Lightning size={20} weight="fill" />} />
            <h2 className="mt-4 font-serif text-[24px] font-medium">Puzzle Dash</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">Three minutes, as many as you can. Misses cost time.</p>
            <span className="mt-auto pt-4 text-[13px] text-muted">
              Best <span className="font-mono text-[34px] font-semibold leading-none text-[#f1cd76]">{stats.bestDash}</span>
            </span>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(4)} className="lg:col-span-2">
          <SpotlightCard href="/puzzles/mix" className="flex h-full items-center gap-4 p-5">
            <Chip icon={<Shuffle size={20} weight="duotone" />} tone="var(--l-best)" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[17px] font-semibold">Healthy mix</h2>
              <p className="text-[13.5px] text-muted">Random puzzles near your rating, any theme.</p>
            </div>
            <ArrowRight size={18} weight="bold" className="text-muted" />
          </SpotlightCard>
        </motion.div>
      </div>

      {/* Themes */}
      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-serif text-[28px] font-medium">By theme</h2>
          <p className="text-[13px] text-muted">From the free Lichess puzzle database</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {THEMES.filter((t) => t.id !== "mix").map((t, i) => (
            <motion.div key={t.id} {...rise(5 + i * 0.5)}>
              <SpotlightCard href={`/puzzles/${t.id}`} className="group flex h-full flex-col p-4">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-surface-2 text-[#f1cd76] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-[-6deg]">
                  {ICONS[t.id] ?? <PuzzlePiece size={20} weight="duotone" />}
                </span>
                <p className="mt-3 text-[15px] font-semibold">{t.name}</p>
                <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{t.blurb}</p>
              </SpotlightCard>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Chip({ icon, tone = "#f1cd76" }: { icon: ReactNode; tone?: string }) {
  return (
    <span
      className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl"
      style={{ color: tone, background: `color-mix(in srgb, ${tone} 14%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone} 25%, transparent)` }}
    >
      {icon}
    </span>
  );
}

function Stat({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: string }) {
  return (
    <div className="glass min-w-[92px] rounded-2xl px-4 py-3">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
        <span style={{ color: tone }}>{icon}</span>
        {label}
      </p>
      <p className="mt-1 font-mono text-[22px] font-semibold tabular-nums">{value}</p>
    </div>
  );
}
