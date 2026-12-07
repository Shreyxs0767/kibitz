"use client";

import { ArrowRight, Link as LinkIcon } from "lucide-react";
import { Chess } from "chess.js";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { DemoBoard } from "@/components/review/DemoBoard";
import { OUTCOME, when } from "@/components/review/GameList";
import { LabelBadge } from "@/components/review/LabelBadge";
import { BotAvatar } from "@/components/play/BotAvatar";
import { fullMoves } from "@/lib/analysis/skills";
import { BOTS, LEVELS } from "@/lib/engine/bots";
import { OPERA_GAME } from "@/lib/game/samples";
import { queueReview } from "@/lib/handoff";
import { fetchChessComGames } from "@/lib/import/chesscom";
import { fetchLichessGames } from "@/lib/import/lichess";
import {
  fetchChessComPlayer,
  fetchLichessPlayer,
  type PlayerCard,
} from "@/lib/import/players";
import { colorOf, outcomeFor, type GameSummary } from "@/lib/import/types";
import { profileStore, useMistakes, useProfile, useStats } from "@/lib/profile";
import { play } from "@/lib/sound";
import { Onboarding } from "./Onboarding";
import { PlayerComparison } from "./PlayerComparison";
import { SkillProfile } from "./SkillProfile";
import { Weaknesses } from "./Weaknesses";

const noop = () => () => {};
const useMounted = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

function finalFen(pgn: string) {
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    const last = c.history({ verbose: true }).at(-1);
    return {
      fen: c.fen(),
      last: last ? { from: last.from, to: last.to } : null,
    };
  } catch {
    return null;
  }
}

function greeting() {
  const h = new Date().getHours();
  return h < 5
    ? "Up late"
    : h < 12
      ? "Good morning"
      : h < 18
        ? "Good afternoon"
        : "Good evening";
}

export function HomeDashboard() {
  const mounted = useMounted();
  const profile = useProfile();
  const stats = useStats();
  // 1200 is where everyone starts: say so until a puzzle has actually been played
  const unrated = stats.puzzlesSolved + stats.puzzlesFailed === 0;
  const mistakes = useMistakes();
  const router = useRouter();
  const [reopen, setReopen] = useState(false);
  const [games, setGames] = useState<GameSummary[] | null>(null);
  const [cards, setCards] = useState<PlayerCard[]>([]);
  const [error, setError] = useState<string | null>(null);

  const linked = !!(profile.chesscom || profile.lichess);
  const name = profile.displayName || profile.chesscom || profile.lichess;
  const showSetup = mounted && (!profile.onboarded || reopen);

  // Recent games and ratings from the linked accounts (public data)
  useEffect(() => {
    if (!profile.chesscom && !profile.lichess) return;
    const ctrl = new AbortController();
    const jobs: Promise<GameSummary[]>[] = [];
    const cardJobs: Promise<PlayerCard>[] = [];
    if (profile.chesscom) {
      jobs.push(
        fetchChessComGames(profile.chesscom, {
          signal: ctrl.signal,
          want: 12,
          maxMonths: 2,
        }),
      );
      cardJobs.push(
        fetchChessComPlayer(profile.chesscom, { signal: ctrl.signal }),
      );
    }
    if (profile.lichess) {
      jobs.push(
        fetchLichessGames(profile.lichess, { signal: ctrl.signal, want: 12 }),
      );
      cardJobs.push(
        fetchLichessPlayer(profile.lichess, { signal: ctrl.signal }),
      );
    }
    Promise.allSettled(jobs).then((res) => {
      if (ctrl.signal.aborted) return;
      const ok = res.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      const failed = res.find((r) => r.status === "rejected") as
        PromiseRejectedResult | undefined;
      setGames(
        ok.sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0)).slice(0, 12),
      );
      setError(
        ok.length === 0 && failed ? (failed.reason as Error).message : null,
      );
    });
    Promise.allSettled(cardJobs).then((res) => {
      if (!ctrl.signal.aborted)
        setCards(
          res.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])),
        );
    });
    return () => ctrl.abort();
  }, [profile.chesscom, profile.lichess]);

  const sideIn = (g: GameSummary) =>
    colorOf(
      g,
      g.source === "chesscom"
        ? profile.chesscom
        : g.source === "lichess"
          ? profile.lichess
          : undefined,
    );

  // Older games for the Last 50 / Last 100 dashboard: same public sources, further back
  const fetchMine = async (want: number, signal: AbortSignal) => {
    const jobs: Promise<GameSummary[]>[] = [];
    if (profile.chesscom)
      jobs.push(
        fetchChessComGames(profile.chesscom, { signal, want, maxMonths: 12 }),
      );
    if (profile.lichess)
      jobs.push(fetchLichessGames(profile.lichess, { signal, want }));
    const res = await Promise.allSettled(jobs);
    const found = res.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    if (!found.length && res[0]?.status === "rejected") throw res[0].reason;
    return found
      .sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0))
      .flatMap((g) => {
        const side = sideIn(g);
        return side ? [{ pgn: g.pgn, side }] : [];
      })
      .slice(0, want);
  };

  const analyze = (g: GameSummary) => {
    play("click");
    queueReview(g.pgn, sideIn(g));
    router.push("/review");
  };

  const best = Math.max(
    0,
    ...cards.flatMap((c) => c.ratings.map((r) => r.rating)),
  );
  const level =
    best ||
    { new: 400, casual: 900, club: 1600, online: 1000 }[
      profile.experience ?? "online"
    ];
  const bot = BOTS.reduce((a, b) =>
    Math.abs(b.rating - level) < Math.abs(a.rating - level) ? b : a,
  );
  const open = mistakes.filter((m) => !m.solved);

  return (
    <div className="w-full space-y-12">
      <AnimatePresence>
        {showSetup && (
          <Onboarding
            onClose={() => {
              profileStore.set((p) => ({ ...p, onboarded: true }));
              setReopen(false);
            }}
          />
        )}
      </AnimatePresence>

      {/* Greeting and the two main actions */}
      <header className="hero space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1
              className="font-serif text-[34px] font-medium leading-tight md:text-[42px]"
              suppressHydrationWarning
            >
              {mounted ? greeting() : "Welcome"}
              {mounted && name ? `, ${name}` : ""}
            </h1>
            <p className="mt-1 text-[15px] text-muted" suppressHydrationWarning>
              {mounted
                ? new Date().toLocaleDateString("en", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })
                : " "}
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/play" className="btn btn-ghost h-10 px-4 text-[14px]">
              Play a bot
            </Link>
            <Link
              href="/review"
              className="btn btn-primary h-10 px-4 text-[14px]"
            >
              Review a game <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        {/* Your numbers in one strip */}
        <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-[var(--primary-soft)] sm:grid-cols-3 lg:grid-cols-6">
          <Metric label="Games reviewed" value={stats.reviews} />
          <Metric
            label={unrated ? "Puzzle rating (start)" : "Puzzle rating"}
            value={stats.puzzleRating}
          />
          <Metric label="Puzzle streak" value={stats.streak} />
          <Metric label="Puzzles solved" value={stats.puzzlesSolved} />
          <Metric label="Best dash" value={stats.bestDash} />
          <Metric label="Bot wins" value={stats.bot.won} />
        </dl>
      </header>

      {/* Latest game and ratings */}
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        {linked && games?.[0] ? (
          <FeaturedGame
            game={games[0]}
            side={sideIn(games[0])}
            onAnalyze={analyze}
          />
        ) : (
          <Panel className="p-6 md:p-8">
            <div className="flex h-full flex-col gap-8 sm:flex-row">
              <div className="flex flex-1 flex-col">
                <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
                  {linked
                    ? "Loading your latest game…"
                    : "Review your first game"}
                </h2>
                <p className="mt-2 max-w-[42ch] text-[15px] leading-relaxed text-muted">
                  Paste or upload any game and Kibby walks you through every
                  move. No account needed, or try a famous game first to see how
                  it works.
                </p>
                <div className="mt-auto flex flex-wrap gap-2 pt-7">
                  <Link
                    href="/review"
                    className="btn btn-primary h-10 px-4 text-[14px]"
                  >
                    Review a game <ArrowRight size={15} />
                  </Link>
                  <button
                    onClick={() => {
                      queueReview(OPERA_GAME, null);
                      router.push("/review");
                    }}
                    className="btn btn-ghost h-10 px-4 text-[14px]"
                  >
                    Try a sample game
                  </button>
                </div>
                {!linked && (
                  <button
                    onClick={() => setReopen(true)}
                    className="mt-4 inline-flex min-h-10 items-center gap-1.5 self-start text-[14px] text-muted hover:text-text"
                  >
                    <LinkIcon size={14} /> Link Chess.com or Lichess to see your
                    games here
                  </button>
                )}
              </div>
              <div className="pointer-events-none mx-auto w-full max-w-[240px] shrink-0">
                <DemoBoard bare />
              </div>
            </div>
          </Panel>
        )}

        <Panel>
          <PanelHead
            title="Ratings"
            action={
              <button
                onClick={() => setReopen(true)}
                className="text-[13px] text-muted hover:text-text"
              >
                {linked ? "Change" : "Link accounts"}
              </button>
            }
          />
          <ul className="divide-y divide-line">
            <RatingRow
              site="Kibitz"
              label={unrated ? "Puzzles (starting)" : "Puzzles"}
              rating={stats.puzzleRating}
            />
            {cards.flatMap((c) =>
              c.ratings
                .slice(0, 3)
                .map((r) => (
                  <RatingRow
                    key={`${c.site}${r.label}`}
                    site={c.site === "chesscom" ? "Chess.com" : "Lichess"}
                    label={r.label}
                    rating={r.rating}
                    best={r.rating === best && best > 0}
                  />
                )),
            )}
          </ul>
          {linked && cards.length === 0 && (
            <div className="space-y-2 p-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-8 rounded-md" />
              ))}
            </div>
          )}
          {!linked && (
            <p className="px-5 pb-5 text-[14px] leading-relaxed text-muted">
              Link Chess.com or Lichess to see your ratings here.
            </p>
          )}
        </Panel>
      </div>

      {/* What keeps costing you games, over your last 10/50/100 reviews */}
      <Weaknesses
        recent={(games ?? [])
          .flatMap((g) => {
            const side = sideIn(g);
            return side ? [{ pgn: g.pgn, side }] : [];
          })
          .slice(0, 10)}
        fetchMore={linked ? fetchMine : undefined}
      />

      {/* Nine skills on one chart, then your win rates next to any player's */}
      <SkillProfile fetchMore={linked ? fetchMine : undefined} />
      {linked && (
        <PlayerComparison
          accounts={{ chesscom: profile.chesscom, lichess: profile.lichess }}
          rivals={(games ?? []).flatMap((g) => {
            const side = sideIn(g);
            return side && (g.source === "chesscom" || g.source === "lichess")
              ? [
                  {
                    site: g.source,
                    name: (side === "w" ? g.black : g.white).name,
                  },
                ]
              : [];
          })}
        />
      )}

      {/* Recent games as a plain table */}
      {linked && (
        <section>
          <SectionHead
            title="Recent games"
            action={
              <Link
                href="/review"
                className="text-[14px] text-muted hover:text-text"
              >
                All games
              </Link>
            }
          />
          {error && (
            <p
              role="alert"
              className="mb-3 panel p-4 text-[14px] text-[var(--l-mistake)]"
            >
              {error}
            </p>
          )}
          <div className="overflow-hidden panel">
            {games === null
              ? Array.from({ length: 4 }, (_, i) => (
                  <div
                    key={i}
                    className="skeleton h-14 border-b border-line last:border-b-0"
                  />
                ))
              : games
                  .slice(1, 9)
                  .map((g) => (
                    <GameRow
                      key={g.id}
                      game={g}
                      side={sideIn(g)}
                      onAnalyze={analyze}
                    />
                  ))}
          </div>
        </section>
      )}

      {/* Training */}
      <section>
        <SectionHead title="Keep training" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <DailyPuzzleCard />
          <Link
            href="/puzzles/mistakes"
            className="group flex flex-col panel p-5 transition-colors hover:border-line-strong"
          >
            <div className="flex items-baseline justify-between">
              <h3 className="text-[16px] font-semibold">Your mistakes</h3>
              {open.length > 0 && (
                <span className="font-mono text-[13px] text-muted">
                  {open.length} open
                </span>
              )}
            </div>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">
              {open.length
                ? "Positions from your reviews, waiting for a second try."
                : "Review a game and its mistakes turn into puzzles here."}
            </p>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {open.slice(0, 4).map((m) => (
                <li
                  key={m.id}
                  className="flex items-center gap-2.5 py-2 text-[13px]"
                >
                  <LabelBadge label={m.label} size={16} />
                  <span className="font-mono font-medium">{m.played}</span>
                  <span className="truncate text-faint">{m.game}</span>
                </li>
              ))}
            </ul>
            {mistakes.length > 0 && (
              <p className="mt-3 text-[13px] text-faint">
                {mistakes.length - open.length} of {mistakes.length} solved
              </p>
            )}
            <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[14px] font-medium">
              Train them{" "}
              <ArrowRight
                size={14}
                className="transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </span>
          </Link>
          <BotCard bot={bot} />
        </div>
      </section>
    </div>
  );
}

function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`overflow-hidden panel ${className}`}>
      {children}
    </section>
  );
}

function PanelHead({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {action}
    </div>
  );
}

function SectionHead({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <h2 className="font-serif text-[25px] font-medium leading-tight">
        {title}
      </h2>
      {action}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="-mb-px -mr-px border-b border-r border-line px-5 py-4">
      <dt className="text-[13px] text-faint">{label}</dt>
      <dd className="mt-1 font-mono text-[22px] font-medium tabular-nums tracking-tight">
        {value}
      </dd>
    </div>
  );
}

/** A PGN header's value, if present. */
const header = (pgn: string, key: string) =>
  pgn.match(new RegExp(`\\[${key} "([^"]*)"\\]`))?.[1];

/** "600+5" → "10+5", "600" → "10 min"; daily and odd formats left out. */
function timeControl(pgn: string) {
  const m = header(pgn, "TimeControl")?.match(/^(\d+)(?:\+(\d+))?$/);
  if (!m) return null;
  const mins = Math.round(Number(m[1]) / 60);
  return m[2] && m[2] !== "0" ? `${mins}+${m[2]}` : `${mins} min`;
}

/** How the game ended, in a few words, from the Termination header. */
function howItEnded(pgn: string) {
  const t = header(pgn, "Termination") ?? "";
  const by = t.match(/(?:won|drawn) by (.+)/i)?.[1];
  if (by) return `by ${by.toLowerCase()}`;
  if (/time/i.test(t)) return "on time";
  return null;
}

const POINTS: Record<string, [string, string]> = {
  "1-0": ["1", "0"],
  "0-1": ["0", "1"],
  "1/2-1/2": ["½", "½"],
};

/** A small result tag: coloured dot and word. */
function Result({ outcome }: { outcome: keyof typeof OUTCOME | null }) {
  if (!outcome) return null;
  const o = OUTCOME[outcome];
  return (
    <span
      className="inline-flex items-center gap-1.5 text-[13px] font-medium"
      style={{ color: o.color }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: o.color }}
      />
      {o.label}
    </span>
  );
}

function FeaturedGame({
  game,
  side,
  onAnalyze,
}: {
  game: GameSummary;
  side: "w" | "b" | null;
  onAnalyze: (g: GameSummary) => void;
}) {
  const end = useMemo(() => finalFen(game.pgn), [game.pgn]);
  const outcome = side ? outcomeFor(game.result, side) : null;
  const opp = side === "b" ? game.white : game.black;
  const [wp, bp] = POINTS[game.result] ?? ["", ""];
  // Opponent on top, you at the bottom, like the board
  const rows = [
    {
      p: side === "b" ? game.white : game.black,
      color: side === "b" ? "w" : "b",
      pts: side === "b" ? wp : bp,
      you: false,
    },
    {
      p: side === "b" ? game.black : game.white,
      color: side === "b" ? "b" : "w",
      pts: side === "b" ? bp : wp,
      you: !!side,
    },
  ];
  const facts = [
    [
      game.speed && game.speed[0].toUpperCase() + game.speed.slice(1),
      timeControl(game.pgn),
    ]
      .filter(Boolean)
      .join(" · "),
    `${fullMoves(game.pgn)} moves`,
    howItEnded(game.pgn),
  ].filter(Boolean) as string[];
  return (
    <Panel>
      <PanelHead
        title="Latest game"
        action={
          <span className="text-[13px] text-faint">{when(game.playedAt)}</span>
        }
      />
      <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-start md:p-6">
        {end && (
          <div className="mx-auto w-full max-w-[220px] shrink-0 sm:mx-0 sm:w-[38%]">
            <MiniBoard
              fen={end.fen}
              flipped={side === "b"}
              lastMove={end.last}
            />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          <Result outcome={outcome} />
          <h3 className="mt-1 text-[24px] font-semibold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]">
            vs {opp.name}
          </h3>
          {game.opening && (
            <p className="mt-1 text-[14px] text-muted">{game.opening}</p>
          )}
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {rows.map((r) => (
              <li
                key={r.color}
                className="flex items-center gap-3 py-2.5 text-[14px]"
              >
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-[4px] border border-line-strong"
                  style={{
                    background: r.color === "w" ? "#f1ede4" : "#26231f",
                  }}
                  aria-label={r.color === "w" ? "White" : "Black"}
                />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {r.p.name}
                  {r.you && (
                    <span className="ml-2 text-[12px] font-normal text-faint">
                      you
                    </span>
                  )}
                </span>
                {r.p.rating ? (
                  <span className="font-mono text-[13px] text-muted">
                    {r.p.rating}
                  </span>
                ) : null}
                <span className="w-5 text-right font-mono font-semibold">
                  {r.pts}
                </span>
              </li>
            ))}
          </ul>
          {facts.length > 0 && (
            <p className="mt-3 text-[13px] text-faint">{facts.join(" · ")}</p>
          )}
          <div className="mt-auto pt-6">
            <button
              onClick={() => onAnalyze(game)}
              className="btn btn-primary h-10 px-4 text-[14px]"
            >
              Review this game <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

/** One recent game as a table row: result, opponent, details, and a review button. */
function GameRow({
  game,
  side,
  onAnalyze,
}: {
  game: GameSummary;
  side: "w" | "b" | null;
  onAnalyze: (g: GameSummary) => void;
}) {
  const outcome = side ? outcomeFor(game.result, side) : null;
  const opp = side === "b" ? game.white : game.black;
  return (
    <div className="flex items-center gap-4 border-b border-line px-4 py-3 last:border-b-0 hover:bg-surface-2">
      <span className="w-14 shrink-0">
        <Result outcome={outcome} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2 text-[14px]">
          <span className="truncate font-medium">{opp.name}</span>
          {opp.rating ? (
            <span className="shrink-0 font-mono text-[12px] text-faint">
              {opp.rating}
            </span>
          ) : null}
        </p>
        <p className="truncate text-[12.5px] text-faint">
          {[
            side === "w" ? "White" : side === "b" ? "Black" : null,
            game.speed,
            game.opening,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <span className="hidden shrink-0 text-[13px] text-faint sm:block">
        {when(game.playedAt)}
      </span>
      <button
        onClick={() => onAnalyze(game)}
        className="btn btn-ghost h-8 shrink-0 px-3 text-[13px]"
      >
        Review
      </button>
    </div>
  );
}

function DailyPuzzleCard() {
  const [puzzle, setPuzzle] = useState<{
    fen: string;
    rating: number;
    flipped: boolean;
    last: { from: string; to: string } | null;
  } | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("https://lichess.org/api/puzzle/daily", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        const c = new Chess();
        for (const san of String(d.game.pgn).split(" ")) c.move(san);
        const last = c.history({ verbose: true }).at(-1);
        setPuzzle({
          fen: c.fen(),
          rating: d.puzzle.rating,
          flipped: c.turn() === "b",
          last: last ? { from: last.from, to: last.to } : null,
        });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);
  return (
    <Link
      href="/puzzles/daily"
      className="group flex flex-col panel p-5 transition-colors hover:border-line-strong"
    >
      <div className="flex items-baseline justify-between">
        <h3 className="text-[16px] font-semibold">Daily puzzle</h3>
        {puzzle && (
          <span className="font-mono text-[13px] text-muted">
            {puzzle.rating}
          </span>
        )}
      </div>
      <p className="mt-1 text-[14px] text-muted">
        {puzzle
          ? `${puzzle.flipped ? "Black" : "White"} to move`
          : "A fresh one every day, from Lichess."}
      </p>
      <div className="mt-4">
        {puzzle ? (
          <MiniBoard
            fen={puzzle.fen}
            flipped={puzzle.flipped}
            lastMove={puzzle.last}
          />
        ) : (
          <div className="skeleton aspect-square rounded-md" />
        )}
      </div>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[14px] font-medium">
        Solve it{" "}
        <ArrowRight
          size={14}
          className="transition-transform duration-200 group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}

/** The suggested bot: avatar, name, level and a one-line description. */
function BotCard({ bot }: { bot: (typeof BOTS)[number] }) {
  const tier = Math.max(
    0,
    LEVELS.findIndex((l) => bot.rating <= l.max),
  );
  return (
    <Link
      href={`/play?bot=${bot.id}`}
      className="group flex flex-col panel p-5 transition-colors hover:border-line-strong"
    >
      <h3 className="text-[16px] font-semibold">A good match for you</h3>
      <p className="mt-1 text-[14px] text-muted">Based on your ratings.</p>
      <div className="mt-5 flex items-center gap-3.5">
        <BotAvatar bot={bot} size={56} />
        <div className="min-w-0">
          <p className="text-[17px] font-semibold">{bot.name}</p>
          <p className="text-[13px] text-faint">
            {LEVELS[tier].name} ·{" "}
            <span className="font-mono">{bot.rating}</span>
          </p>
        </div>
      </div>
      <p className="mt-4 line-clamp-3 text-[14px] leading-relaxed text-muted">
        {bot.blurb}
      </p>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[14px] font-medium">
        {/* "Dr. Okafor", not "Dr." */}
        Play{" "}
        {/\.$/.test(bot.name.split(" ")[0])
          ? bot.name
          : bot.name.split(" ")[0]}{" "}
        <ArrowRight
          size={14}
          className="transition-transform duration-200 group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}

/** One rating row: site and time control on the left, the number on the right. */
function RatingRow({
  site,
  label,
  rating,
  best = false,
}: {
  site: string;
  label: string;
  rating: number;
  best?: boolean;
}) {
  return (
    <li className="flex items-center justify-between gap-3 px-5 py-3">
      <div className="min-w-0">
        <p className="text-[14px] font-medium">
          {label}
          {best && (
            <span className="ml-2 text-[12px] font-normal text-gold">best</span>
          )}
        </p>
        <p className="text-[12.5px] text-faint">{site}</p>
      </div>
      <p className="font-mono text-[20px] font-medium tabular-nums tracking-tight">
        {rating}
      </p>
    </li>
  );
}
