"use client";

import { ArrowRight, Heart, RotateCcw, Search, Shuffle, Timer, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { toneVar } from "@/components/ui/FeatureIcon";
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
        <dl className="flex divide-x divide-line rounded-xl border border-line bg-[var(--primary-soft)]">
          {[
            ["Rating", stats.puzzleRating],
            ["Streak", stats.streak],
            ["Solved", stats.puzzlesSolved],
          ].map(([label, value]) => (
            <div key={label} className="px-5 py-3">
              <dt className="text-[12px] text-faint">{label}</dt>
              <dd className="font-mono text-[20px] font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* Smart Shuffle: the main thing to do here */}
        <Link href="/puzzles/smart" className="group flex flex-col panel p-6">
          <p className="text-[13px] text-muted">Made for you</p>
          <h2 className="mt-1 font-serif text-[30px] font-medium leading-tight">Smart Shuffle</h2>
          <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-muted">
            Your own mistakes, mixed with puzzles on the themes you miss most. Three wrong moves and the run ends.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px] text-muted">
            <span className="flex gap-1" aria-label="Three lives">
              {[0, 1, 2].map((i) => (
                <Heart key={i} size={14} className="text-[var(--l-blunder)]" />
              ))}
            </span>
            <span>
              Best run <span className="font-mono text-text">{training.bestShuffle}</span>
            </span>
            {weak[0] && <span>Working on {themeName(weak[0])}</span>}
          </div>
          <span className="btn btn-primary mt-6 h-10 self-start rounded-lg px-4 text-[14px]">
            Start a run <ArrowRight size={15} />
          </span>
        </Link>

        {/* Daily puzzle */}
        <Link href="/puzzles/daily" className="group flex items-center gap-5 panel p-6">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-muted">{/* daily only arrives in the browser, so the date never renders on the server */}
              {daily ? new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }) : "Today"}</p>
            <h2 className="mt-1 font-serif text-[25px] font-medium leading-tight">Daily puzzle</h2>
            <p className="mt-1 text-[14px] text-muted">{daily?.rating ? `Rated ${daily.rating}` : "A fresh one every day."}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium">
              Solve it <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
          <div className="w-[96px] shrink-0 overflow-hidden rounded-md sm:w-[132px]">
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
            return (
              <div key={g}>
                <h3 className="mb-2 flex items-baseline gap-2 text-[15px] font-semibold">
                  {g} <span className="font-mono text-[12px] font-normal text-faint">{list.length}</span>
                </h3>
                <ul className="grid border-t border-line sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3">
                  {list.map((t) => {
                    const record = training.themes[t.id];
                    const solved = record ? record.tried - record.missed : 0;
                    return (
                      <li key={t.id} className="border-b border-line">
                        <Link href={`/puzzles/${t.id}`} className="group flex items-center gap-3 py-3">
                          <span className="min-w-0 flex-1">
                            <span className="block text-[14.5px] font-medium underline-offset-4 group-hover:underline">{t.name}</span>
                            <span className="block truncate text-[12.5px] text-faint">{t.blurb}</span>
                          </span>
                          {record && record.tried > 0 && (
                            <span className="font-mono text-[12px] tabular-nums text-muted" title={`${solved} solved of ${record.tried}`}>
                              {solved}/{record.tried}
                            </span>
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
