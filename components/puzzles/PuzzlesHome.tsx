"use client";

import {
  ArrowBendUpRight,
  ArrowFatUp,
  ArrowRight,
  ArrowsSplit,
  BookOpen,
  Brain,
  Broom,
  CalendarStar,
  CastleTurret,
  Clock,
  Crosshair,
  Crown,
  Eye,
  Fire,
  Footprints,
  Heart,
  Hourglass,
  Lightning,
  LockSimple,
  MagnifyingGlass,
  Magnet,
  Medal,
  Prohibit,
  PushPin,
  PuzzlePiece,
  Rocket,
  Scales,
  Shield,
  ShieldSlash,
  Shuffle,
  Sword,
  Target,
  Timer,
  Trophy,
  type Icon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { KnightGlyph } from "@/components/shell/PawnIcon";
import { FeatureIcon, TONES, type Tone } from "@/components/ui/FeatureIcon";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { useMistakes, useStats, useTraining } from "@/lib/profile";
import { fetchDaily, THEME_GROUPS, THEMES, themeName, weakestThemes, type Puzzle, type ThemeGroup } from "@/lib/puzzles/lichess";

// A glyph for each theme that has an obvious one; the rest use their group's
const ICONS: Record<string, Icon | typeof KnightGlyph> = {
  fork: ArrowsSplit,
  pin: PushPin,
  skewer: Crosshair,
  discoveredAttack: Eye,
  discoveredCheck: Eye,
  doubleCheck: Lightning,
  hangingPiece: Target,
  sacrifice: Fire,
  deflection: ArrowBendUpRight,
  attraction: Magnet,
  capturingDefender: ShieldSlash,
  trappedPiece: LockSimple,
  clearance: Broom,
  interference: Prohibit,
  intermezzo: Hourglass,
  xRayAttack: Eye,
  smotheredMate: KnightGlyph,
  quietMove: Footprints,
  defensiveMove: Shield,
  zugzwang: Scales,
  equality: Scales,
  promotion: ArrowFatUp,
  underPromotion: KnightGlyph,
  advancedPawn: Rocket,
  castling: CastleTurret,
  knightEndgame: KnightGlyph,
  opening: BookOpen,
  oneMove: Lightning,
  short: Clock,
  long: Clock,
  veryLong: Clock,
  master: Medal,
  masterVsMaster: Medal,
  superGM: Medal,
  mix: Shuffle,
};

const GROUPS: Record<ThemeGroup, { icon: Icon; tone: Tone }> = {
  Tactics: { icon: Sword, tone: "red" },
  Checkmates: { icon: Crown, tone: "gold" },
  Strategy: { icon: Brain, tone: "blue" },
  "Pawns and special moves": { icon: PuzzlePiece, tone: "green" },
  Endgames: { icon: Trophy, tone: "teal" },
  "Phase and length": { icon: Target, tone: "orange" },
};

const rise = (i: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.05, duration: 0.5, ease: [0.23, 1, 0.32, 1] as const },
});

// Three positions for the shuffle deck on the Smart Shuffle card
const DECK = [
  "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
  "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
  "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7",
];

export function PuzzlesHome() {
  const stats = useStats();
  const training = useTraining();
  const weak = weakestThemes(training.themes);
  const mistakes = useMistakes();
  const open = mistakes.filter((m) => !m.solved).length;
  const [daily, setDaily] = useState<Puzzle | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = THEMES.filter((t) => t.group && `${t.name} ${t.blurb} ${t.group}`.toLowerCase().includes(q));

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
            Thousands of real-game puzzles by theme, a daily challenge, timed dashes, and a shuffle built from the mistakes in your own games.
          </p>
        </div>
        <div className="flex gap-2">
          <Stat icon={<Brain size={16} weight="fill" />} label="Rating" value={stats.puzzleRating} tone="#f1cd76" />
          <Stat icon={<Fire size={16} weight="fill" />} label="Streak" value={stats.streak} tone="#f0a07a" />
          <Stat icon={<Trophy size={16} weight="fill" />} label="Solved" value={stats.puzzlesSolved} tone="var(--l-best)" />
        </div>
      </motion.div>

      {/* Built from you */}
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <motion.div {...rise(1)}>
          <SpotlightCard href="/puzzles/smart" tilt className="group flex h-full flex-col gap-6 overflow-hidden p-6 sm:flex-row sm:items-center">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <FeatureIcon icon={Shuffle} tone="violet" />
                <span className="rounded-full bg-[rgb(241_205_118/0.14)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#f1cd76]">Made for you</span>
              </div>
              <h2 className="mt-4 font-serif text-[30px] font-medium leading-tight">Smart Shuffle</h2>
              <p className="mt-1 max-w-[40ch] text-[14px] leading-relaxed text-muted">
                Your own mistakes, mixed with puzzles on the themes you miss most. Three wrong moves and the run ends.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                {[0, 1, 2].map((i) => (
                  <Heart key={i} size={16} weight="fill" className="text-[var(--l-blunder)]" />
                ))}
                <span className="ml-1 text-muted">
                  Best run <span className="font-mono font-semibold text-text">{training.bestShuffle}</span>
                </span>
                {weak[0] && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-muted">Working on {themeName(weak[0])}</span>}
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#f1cd76]">
                Start a run <ArrowRight size={15} weight="bold" />
              </span>
            </div>
            {/* A little deck of boards that fans out on hover */}
            <div className="relative mx-auto h-[170px] w-[170px] shrink-0 [perspective:900px]" aria-hidden>
              {DECK.map((fen, i) => (
                <div
                  key={fen}
                  className="absolute inset-0 rounded-[10px] p-[3px] shadow-[0_18px_30px_-12px_rgb(0_0_0/0.7)] transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] [transform:rotateX(18deg)_rotateZ(var(--r))_translateZ(var(--z))] group-hover:[transform:rotateX(18deg)_rotateZ(var(--rh))_translateX(var(--x))_translateZ(var(--z))]"
                  style={
                    {
                      background: "var(--board-frame)",
                      "--r": `${(i - 1) * 5}deg`,
                      "--rh": `${(i - 1) * 14}deg`,
                      "--x": `${(i - 1) * 34}px`,
                      "--z": `${i * 12}px`,
                    } as React.CSSProperties
                  }
                >
                  <MiniBoard fen={fen} />
                </div>
              ))}
            </div>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(2)}>
          <SpotlightCard href="/puzzles/smart-dash" tilt className="relative flex h-full flex-col overflow-hidden p-6">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgb(240_160_122/0.3),transparent_70%)]" />
            <FeatureIcon icon={Timer} tone="orange" />
            <h2 className="mt-4 font-serif text-[24px] font-medium">Smart Dash</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">Two minutes on your weak spots. See how fast you solved each one at the end.</p>
            <span className="mt-auto pt-4 text-[13px] text-muted">
              Best <span className="font-mono text-[34px] font-semibold leading-none text-[#f1cd76]">{training.bestSmartDash}</span>
            </span>
          </SpotlightCard>
        </motion.div>
      </div>

      {/* Modes */}
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr_1fr]">
        <motion.div {...rise(1)} className="lg:row-span-2">
          <SpotlightCard href="/puzzles/daily" tilt className="flex h-full flex-col p-6 sm:flex-row lg:flex-col">
            <div className="flex-1">
              <FeatureIcon icon={CalendarStar} tone="gold" />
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
            <FeatureIcon icon={PuzzlePiece} tone="red" />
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
            <FeatureIcon icon={Lightning} tone="orange" />
            <h2 className="mt-4 font-serif text-[24px] font-medium">Puzzle Dash</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">Three minutes, as many as you can. Misses cost time.</p>
            <span className="mt-auto pt-4 text-[13px] text-muted">
              Best <span className="font-mono text-[34px] font-semibold leading-none text-[#f1cd76]">{stats.bestDash}</span>
            </span>
          </SpotlightCard>
        </motion.div>

        <motion.div {...rise(4)} className="lg:col-span-2">
          <SpotlightCard href="/puzzles/mix" className="flex h-full items-center gap-4 p-5">
            <FeatureIcon icon={Shuffle} tone="green" />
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
        <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-[28px] font-medium">By theme</h2>
            <p className="text-[13px] text-muted">{THEMES.length - 1} themes from the free Lichess puzzle database</p>
          </div>
          <label className="glass flex h-11 w-full items-center gap-2 rounded-xl px-3.5 sm:w-[280px]">
            <MagnifyingGlass size={17} className="shrink-0 text-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a theme: fork, smothered…"
              aria-label="Find a puzzle theme"
              className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
            />
          </label>
        </div>
        {THEME_GROUPS.map((g) => {
          const list = shown.filter((t) => t.group === g);
          if (!list.length) return null;
          const { icon: GroupIcon, tone } = GROUPS[g];
          const [light, dark] = TONES[tone];
          return (
            <div key={g} className="mt-8">
              <h3 className="mb-4 flex items-center gap-3">
                <FeatureIcon icon={GroupIcon} tone={tone} size={34} />
                <span className="font-serif text-[22px] font-medium">{g}</span>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[12px] text-muted">{list.length}</span>
                <span aria-hidden className="h-px flex-1" style={{ background: `linear-gradient(90deg, color-mix(in srgb, ${light} 30%, transparent), transparent)` }} />
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {list.map((t) => {
                  const Glyph = ICONS[t.id] ?? GroupIcon;
                  const record = training.themes[t.id];
                  const solved = record ? record.tried - record.missed : 0;
                  return (
                    <SpotlightCard key={t.id} href={`/puzzles/${t.id}`} tilt className="group flex h-full flex-col p-4">
                      {/* The group's colour glows in from the corner on hover */}
                      <span
                        aria-hidden
                        className="pointer-events-none absolute -left-8 -top-8 h-28 w-28 rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                        style={{ background: `radial-gradient(closest-side, color-mix(in srgb, ${dark} 40%, transparent), transparent)` }}
                      />
                      <span className="relative flex items-start justify-between">
                        <span
                          className="grid h-10 w-10 place-items-center rounded-xl transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-[-6deg]"
                          style={{
                            color: light,
                            background: `linear-gradient(155deg, color-mix(in srgb, ${light} 18%, var(--surface-2)), color-mix(in srgb, ${dark} 22%, var(--surface-2)))`,
                            boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.08), 0 0 0 1px color-mix(in srgb, ${light} 16%, transparent)`,
                          }}
                        >
                          <Glyph size={20} weight="duotone" />
                        </span>
                        <ArrowRight size={15} weight="bold" className="mt-1 -translate-x-1 text-faint opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
                      </span>
                      <p className="relative mt-3 text-[15px] font-semibold">{t.name}</p>
                      <p className="relative mt-0.5 text-[12.5px] leading-snug text-muted">{t.blurb}</p>
                      {record && record.tried > 0 && (
                        <span className="relative mt-auto flex items-center gap-2 pt-3 text-[11px] text-faint">
                          <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
                            <span className="block h-full rounded-full" style={{ width: `${(solved / record.tried) * 100}%`, background: light }} />
                          </span>
                          <span className="font-mono tabular-nums">
                            {solved}/{record.tried}
                          </span>
                        </span>
                      )}
                    </SpotlightCard>
                  );
                })}
              </div>
            </div>
          );
        })}
        {shown.length === 0 && (
          <p className="mt-6 rounded-2xl bg-surface-2 px-5 py-8 text-center text-[14px] text-muted">
            No theme matches &ldquo;{query}&rdquo;. Try &ldquo;mate&rdquo;, &ldquo;pin&rdquo; or &ldquo;endgame&rdquo;.
          </p>
        )}
      </section>
    </div>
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
