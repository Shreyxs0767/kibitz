"use client";

import { ArrowRight, Brain, CalendarDays, CircleCheck, Clock, Crosshair, Crown, Flag, Flame, Heart, Puzzle as PuzzleIcon, RotateCcw, Search, Shuffle, Sparkles, Timer, TrendingUp, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { toneVar, type Tone } from "@/components/ui/FeatureIcon";

/** An icon and colour for each group of themes. */
const GROUP_LOOK: Record<string, [typeof Flag, Tone]> = {
  Tactics: [Crosshair, "orange"],
  Checkmates: [Crown, "red"],
  Strategy: [Brain, "violet"],
  "Pawns and special moves": [TrendingUp, "green"],
  Endgames: [Flag, "teal"],
  "Phase and length": [Clock, "blue"],
};

/** A coloured call-to-action pill inside a linked card. */
function Cta({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg px-3.5 text-[14px] font-semibold text-[var(--tone)] transition-colors [background:color-mix(in_srgb,var(--tone)_15%,transparent)] group-hover:[background:color-mix(in_srgb,var(--tone)_24%,transparent)]">
      {children}
      <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-0.5" />
    </span>
  );
}
import { useMistakes, useStats, useTraining } from "@/lib/profile";
import { fetchDaily, THEME_GROUPS, THEMES, themeName, weakestThemes, type Puzzle } from "@/lib/puzzles/lichess";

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

  const modes = [
    { href: "/puzzles/mistakes", icon: RotateCcw, tone: "red" as const, name: "Your mistakes", about: open ? `${open} position${open === 1 ? "" : "s"} from your reviews` : "Review a game and its mistakes land here", stat: open, unit: "open" },
    { href: "/puzzles/smart-dash", icon: Timer, tone: "blue" as const, name: "Smart Dash", about: "Two minutes on your weak spots", stat: training.bestSmartDash, unit: "best" },
    { href: "/puzzles/dash", icon: Zap, tone: "gold" as const, name: "Puzzle Dash", about: "Three minutes, as many as you can. Misses cost time", stat: stats.bestDash, unit: "best" },
    { href: "/puzzles/mix", icon: Shuffle, tone: "green" as const, name: "Healthy mix", about: "Random puzzles near your rating, any theme" },
  ];

  return (
    <div className="w-full space-y-12 pb-10">
      <header className="hero flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="page-title">Puzzles</h1>
          <p className="mt-1 max-w-[56ch] text-[15px] text-muted">Real-game puzzles by theme, a daily challenge, timed dashes, and a shuffle built from your own mistakes.</p>
        </div>
        <dl className="grid grid-cols-3 gap-2.5">
          {(
            [
              ["Rating", stats.puzzleRating, PuzzleIcon, "orange"],
              ["Streak", stats.streak, Flame, "red"],
              ["Solved", stats.puzzlesSolved, CircleCheck, "green"],
            ] as const
          ).map(([label, value, Icon, tone]) => (
            <div key={label} className="tinted flex min-w-[104px] flex-col rounded-xl border border-line px-4 py-3" style={toneVar(tone)}>
              <span className="icon-chip !h-7 !w-7 !rounded-lg" aria-hidden>
                <Icon size={15} />
              </span>
              <dt className="order-last mt-1 text-[12px] font-medium text-muted">{label}</dt>
              <dd className="mt-2.5 font-mono text-[22px] font-medium leading-none tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* Smart Shuffle: the main thing to do here */}
        <Link href="/puzzles/smart" className="tinted group flex flex-col panel p-6" style={toneVar("violet")}>
          <div className="flex items-center gap-3">
            <span className="icon-chip !h-10 !w-10">
              <Sparkles size={19} />
            </span>
            <span className="rounded-full px-2.5 py-1 text-[12px] font-semibold text-[var(--tone)] [background:color-mix(in_srgb,var(--tone)_14%,transparent)]">
              Made for you
            </span>
          </div>
          <h2 className="mt-4 font-serif text-[30px] font-medium leading-tight">Smart Shuffle</h2>
          <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-muted">
            Your own mistakes, mixed with puzzles on the themes you miss most. Three wrong moves and the run ends.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-[13px]">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2/60 px-3 py-1.5" aria-label="Three lives">
              {[0, 1, 2].map((i) => (
                <Heart key={i} size={14} className="fill-[var(--l-blunder)] text-[var(--l-blunder)]" />
              ))}
              <span className="ml-1 text-muted">3 lives</span>
            </span>
            <span className="rounded-lg border border-line bg-surface-2/60 px-3 py-1.5 text-muted">
              Best run <span className="font-mono font-medium text-text">{training.bestShuffle}</span>
            </span>
            {weak[0] && (
              <span className="rounded-lg border border-line bg-surface-2/60 px-3 py-1.5 text-muted">
                Working on <span className="font-medium text-text">{themeName(weak[0])}</span>
              </span>
            )}
          </div>
          <span className="mt-auto pt-6">
            <Cta>Start a run</Cta>
          </span>
        </Link>

        {/* Daily puzzle */}
        <Link href="/puzzles/daily" className="tinted group flex items-center gap-5 panel p-6" style={toneVar("orange")}>
          <div className="min-w-0 flex-1">
            <span className="icon-chip !h-10 !w-10 mb-4">
              <CalendarDays size={19} />
            </span>
            <p className="text-[13px] text-muted">{/* daily only arrives in the browser, so the date never renders on the server */}
              {daily ? new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }) : "Today"}</p>
            <h2 className="mt-1 font-serif text-[25px] font-medium leading-tight">Daily puzzle</h2>
            <p className="mt-1 text-[14px] text-muted">{daily?.rating ? `Rated ${daily.rating}` : "A fresh one every day."}</p>
            <span className="mt-5 flex">
              <Cta>Solve it</Cta>
            </span>
          </div>
          <div className="w-[110px] shrink-0 overflow-hidden rounded-lg shadow-lg ring-1 ring-line sm:w-[160px]">
            {daily ? <MiniBoard fen={daily.fenBefore} flipped={daily.fenBefore.split(" ")[1] === "w"} /> : <div className="skeleton aspect-square w-full" />}
          </div>
        </Link>
      </div>

      {/* Other modes, as a plain list */}
      <section>
        <h2 className="mb-3 font-serif text-[25px] font-medium leading-tight">More ways to train</h2>
        <ul className="divide-y divide-line panel">
          {modes.map((m) => (
            <li key={m.href}>
              <Link href={m.href} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2">
                <span className="icon-chip" style={toneVar(m.tone)}>
                  <m.icon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{m.name}</span>
                  <span className="block text-[13px] text-muted">{m.about}</span>
                </span>
                {m.unit && (
                  <span className="text-right">
                    <span className="block font-mono text-[18px] tabular-nums">{m.stat}</span>
                    <span className="block text-[11.5px] text-faint">{m.unit}</span>
                  </span>
                )}
                <ArrowRight size={15} className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-text" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Themes */}
      <section>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-[25px] font-medium leading-tight">By theme</h2>
            <p className="text-[14px] text-muted">{THEMES.length - 1} themes from the free Lichess puzzle database</p>
          </div>
          <label className="flex h-10 w-full items-center gap-2 rounded-lg border border-line px-3 focus-within:border-line-strong sm:w-[280px]">
            <Search size={16} className="shrink-0 text-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a theme: fork, smothered…"
              aria-label="Find a puzzle theme"
              className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
            />
          </label>
        </div>
        <div className="space-y-10">
          {THEME_GROUPS.map((g) => {
            const list = shown.filter((t) => t.group === g);
            if (!list.length) return null;
            const [GroupIcon, tone] = GROUP_LOOK[g] ?? [PuzzleIcon, "blue"];
            return (
              <div key={g} style={toneVar(tone)}>
                <h3 className="mb-3 flex items-center gap-2.5 text-[16px] font-semibold">
                  <span className="icon-chip !h-8 !w-8 !rounded-lg">
                    <GroupIcon size={16} />
                  </span>
                  {g}
                  <span className="rounded-full px-2 py-0.5 font-mono text-[11.5px] font-medium text-[var(--tone)] [background:color-mix(in_srgb,var(--tone)_14%,transparent)]">
                    {list.length}
                  </span>
                </h3>
                <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((t) => {
                    const record = training.themes[t.id];
                    const solved = record ? record.tried - record.missed : 0;
                    return (
                      <li key={t.id}>
                        <Link
                          href={`/puzzles/${t.id}`}
                          className="group relative flex h-full items-center gap-3 overflow-hidden rounded-xl border border-line bg-surface-2/40 py-3 pl-4 pr-3.5 transition-colors hover:border-line-strong hover:bg-surface-2"
                        >
                          {/* The group's colour as a thin stripe down the left edge */}
                          <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-[var(--tone)] opacity-70 transition-opacity group-hover:opacity-100" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[14.5px] font-medium">{t.name}</span>
                            <span className="block truncate text-[12.5px] text-faint">{t.blurb}</span>
                            {record && record.tried > 0 && (
                              <span className="mt-2 block h-1 overflow-hidden rounded-full bg-surface-3">
                                <span className="block h-full rounded-full bg-[var(--tone)]" style={{ width: `${(solved / record.tried) * 100}%` }} />
                              </span>
                            )}
                          </span>
                          {record && record.tried > 0 ? (
                            <span className="font-mono text-[12px] tabular-nums text-muted" title={`${solved} solved of ${record.tried}`}>
                              {solved}/{record.tried}
                            </span>
                          ) : (
                            <ArrowRight size={14} className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-text" />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        {shown.length === 0 && (
          <p className="panel px-5 py-8 text-center text-[14px] text-muted">
            No theme matches &ldquo;{query}&rdquo;. Try &ldquo;mate&rdquo;, &ldquo;pin&rdquo; or &ldquo;endgame&rdquo;.
          </p>
        )}
      </section>
    </div>
  );
}
