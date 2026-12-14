"use client";

import { ArrowRight, Bot as BotIcon, CircleCheck, Clock, Flag, Hash, FileSearch, Flame, Link as LinkIcon, Puzzle, Target, Zap } from "lucide-react";
import { KnightGlyph, PawnIcon } from "@/components/shell/PawnIcon";
import { Chess } from "chess.js";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { DemoBoard } from "@/components/review/DemoBoard";
import { OUTCOME, when } from "@/components/review/GameList";
import { useGameFilters } from "@/components/review/GameFilters";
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
import { toneVar, type Tone } from "@/components/ui/FeatureIcon";
import { Segmented } from "./Weaknesses";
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
  // The sidebar's "Link account" button: /home?link=1 from another page, or an event when already here
  useEffect(() => {
    const open = () => setReopen(true);
    if (new URLSearchParams(location.search).has("link")) {
      open();
      history.replaceState(null, "", "/home");
    }
    window.addEventListener("kibitz:link", open);
    return () => window.removeEventListener("kibitz:link", open);
  }, []);
  const [games, setGames] = useState<GameSummary[] | null>(null);
  const [cards, setCards] = useState<PlayerCard[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [site, setSite] = useState<"all" | "chesscom" | "lichess">("all");

  const linked = !!(profile.chesscom || profile.lichess);
  const [more, setMore] = useState(0);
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
          want: 30,
          maxMonths: 3,
        }),
      );
      cardJobs.push(
        fetchChessComPlayer(profile.chesscom, { signal: ctrl.signal }),
      );
    }
    if (profile.lichess) {
      jobs.push(
        fetchLichessGames(profile.lichess, { signal: ctrl.signal, want: 30 }),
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
      // Up to 30 per site, so the site switch and the filters still have a full list
      setGames(ok.sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0)));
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

  const filters = useGameFilters((games ?? []).filter((g) => site === "all" || g.source === site), sideIn);
  // The newest game is already featured above, unless you're filtering or looking at one site
  const listed = filters.shown.filter((g) => filters.active || site !== "all" || g !== games?.[0]);
  const visible = listed.slice(0, 8 + more);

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
            start={reopen ? "connect" : "ask"}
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
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <Metric label="Games reviewed" value={stats.reviews} icon={FileSearch} tone="blue" />
          <Metric
            label={unrated ? "Puzzle rating (start)" : "Puzzle rating"}
            value={stats.puzzleRating}
            icon={Puzzle}
            tone="orange"
          />
          <Metric label="Puzzle streak" value={stats.streak} icon={Flame} tone="red" />
          <Metric label="Puzzles solved" value={stats.puzzlesSolved} icon={CircleCheck} tone="green" />
          <Metric label="Best dash" value={stats.bestDash} icon={Zap} tone="gold" />
          <Metric label="Bot wins" value={stats.bot.won} icon={BotIcon} tone="violet" />
        </dl>

        {mounted && !linked && (
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line-strong bg-[var(--primary-soft)] p-4">
            <span className="icon-chip" style={toneVar("green")}>
              <LinkIcon size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold">Link your Chess.com or Lichess account</p>
              <p className="text-[13.5px] text-muted">Your games show up here and on Review, ready to analyse. Just your username, no password.</p>
            </div>
            <button onClick={() => setReopen(true)} className="btn btn-primary h-10 px-4 text-[14px]">
              Link account <ArrowRight size={15} />
            </button>
          </div>
        )}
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
              <div className="flex flex-wrap items-center justify-end gap-2">
                {filters.button}
                {profile.chesscom && profile.lichess ? (
                  <Segmented
                    options={["all", "chesscom", "lichess"] as const}
                    value={site}
                    onChange={setSite}
                    label="Which site's games"
                    render={(o) => ({ all: "All games", chesscom: "Chess.com", lichess: "Lichess" })[o]}
                  />
                ) : (
                  <Link href="/review" className="text-[14px] text-muted hover:text-text">
                    All games
                  </Link>
                )}
              </div>
            }
          />
          {filters.panel}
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
              : visible.map((g) => (
                  <GameRow key={g.id} game={g} side={sideIn(g)} onAnalyze={analyze} />
                ))}
            {games !== null && listed.length === 0 && (
              <p className="px-4 py-8 text-center text-[14px] text-muted">
                No games match these filters.{" "}
                <button type="button" onClick={filters.reset} className="font-semibold text-text underline-offset-2 hover:underline">
                  Reset
                </button>
              </p>
            )}
          </div>
          {listed.length > visible.length && (
            <button
              type="button"
              onClick={() => setMore((m) => m + 8)}
              className="pressable mt-3 w-full panel py-2.5 text-[14px] font-semibold text-muted hover:bg-surface-2 hover:text-text"
            >
              Show more ({listed.length - visible.length} left)
            </button>
          )}
        </section>
      )}

      {/* Training */}
      <section>
        <SectionHead title="Keep training" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <DailyPuzzleCard />
          <Link
            href="/puzzles/mistakes"
            className="tinted group flex flex-col panel p-5 transition-colors hover:border-line-strong"
            style={toneVar("red")}
          >
            <CardHead icon={Target} title="Your mistakes" note={open.length > 0 ? `${open.length} open` : undefined} />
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
              <div className="mt-4">
                <div className="flex justify-between text-[13px] text-muted">
                  <span>Solved</span>
                  <span className="font-mono">
                    {mistakes.length - open.length} / {mistakes.length}
                  </span>
                </div>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <span
                    className="block h-full rounded-full bg-[var(--tone)]"
                    style={{ width: `${((mistakes.length - open.length) / mistakes.length) * 100}%` }}
                  />
                </span>
              </div>
            )}
            <CardCta>Train them</CardCta>
          </Link>
          <BotCard bot={bot} record={stats.bots[bot.id]} />
        </div>
      </section>
    </div>
  );
}

function Panel({
  children,
  className = "",
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <section className={`overflow-hidden panel ${className}`} style={style}>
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

function Metric({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof Flame; tone: Tone }) {
  return (
    <div
      className="tinted flex flex-col rounded-xl border border-line px-4 py-3.5"
      style={toneVar(tone)}
    >
      <span className="icon-chip !h-8 !w-8 !rounded-lg" aria-hidden>
        <Icon size={16} />
      </span>
      <dt className="order-last mt-1.5 text-[12.5px] font-medium leading-snug text-muted">{label}</dt>
      <dd className="mt-3 font-mono text-[26px] font-medium leading-none tabular-nums tracking-tight">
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
function Result({ outcome, pill = false }: { outcome: keyof typeof OUTCOME | null; pill?: boolean }) {
  if (!outcome) return null;
  const o = OUTCOME[outcome];
  if (pill)
    return (
      <span
        className="inline-flex h-6 items-center rounded-full px-2.5 text-[12.5px] font-semibold"
        style={{ color: o.color, background: `color-mix(in srgb, ${o.color} 14%, transparent)` }}
      >
        {o.label}
      </span>
    );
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
  const facts = (
    [
      [
        Clock,
        [game.speed && game.speed[0].toUpperCase() + game.speed.slice(1), timeControl(game.pgn)]
          .filter(Boolean)
          .join(" · "),
      ],
      [Hash, `${fullMoves(game.pgn)} moves`],
      [Flag, howItEnded(game.pgn)],
    ] as const
  ).filter(([, t]) => t);
  const tone = outcome ? OUTCOME[outcome].color : "var(--muted)";
  const lichess = game.source === "lichess";
  return (
    <Panel className="tinted" style={{ "--tone": tone } as React.CSSProperties}>
      <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <span className="icon-chip" style={toneVar(lichess ? "blue" : "green")} title={lichess ? "Lichess" : "Chess.com"}>
          {lichess ? <KnightGlyph size={17} /> : <PawnIcon size={17} />}
        </span>
        <h2 className="flex-1 text-[15px] font-semibold">Latest game</h2>
        <span className="text-[13px] text-faint">{when(game.playedAt)}</span>
      </div>
      <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-start md:p-6">
        {end && (
          <div className="mx-auto w-full max-w-[240px] shrink-0 overflow-hidden rounded-lg shadow-[0_12px_30px_-12px_rgb(0_0_0/0.5)] sm:mx-0 sm:w-[40%]">
            <MiniBoard
              fen={end.fen}
              flipped={side === "b"}
              lastMove={end.last}
            />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          <span>
            <Result outcome={outcome} pill />
          </span>
          <h3 className="mt-1 text-[24px] font-semibold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]">
            vs {opp.name}
          </h3>
          {game.opening && (
            <p className="mt-1 text-[14px] text-muted">{game.opening}</p>
          )}
          <ul className="mt-4 space-y-2">
            {rows.map((r) => (
              <li
                key={r.color}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-[14px] ${r.you ? "border-line-strong bg-surface-2" : "border-line"}`}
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
                <span
                  className="grid h-7 w-7 place-items-center rounded-md font-mono text-[13px] font-semibold"
                  style={{
                    color: r.pts === "1" ? "var(--l-best)" : r.pts === "0" ? "var(--l-blunder)" : "var(--l-forced)",
                    background: `color-mix(in srgb, ${r.pts === "1" ? "var(--l-best)" : r.pts === "0" ? "var(--l-blunder)" : "var(--l-forced)"} 14%, transparent)`,
                  }}
                >
                  {r.pts}
                </span>
              </li>
            ))}
          </ul>
          {facts.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {facts.map(([Icon, t]) => (
                <li key={t} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-line px-2.5 text-[12.5px] text-muted">
                  <Icon size={13} /> {t}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto pt-6">
            <button
              onClick={() => onAnalyze(game)}
              className="btn btn-primary h-11 w-full px-4 text-[14px] sm:w-auto"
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
    <div className="flex items-center gap-4 border-b border-line px-4 py-3 transition-colors last:border-b-0 hover:bg-surface-2">
      <span
        className="icon-chip"
        style={toneVar(game.source === "lichess" ? "blue" : "green")}
        title={game.source === "lichess" ? "Lichess" : "Chess.com"}
      >
        {game.source === "lichess" ? <KnightGlyph size={17} /> : <PawnIcon size={17} />}
      </span>
      <span className="w-16 shrink-0">
        <Result outcome={outcome} pill />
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
      className="tinted group flex flex-col panel p-5 transition-colors hover:border-line-strong"
      style={toneVar("orange")}
    >
      <CardHead icon={Puzzle} title="Daily puzzle" note={puzzle ? String(puzzle.rating) : undefined} />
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
      <CardCta>Solve it</CardCta>
    </Link>
  );
}

/** The suggested bot: avatar, name, level and a one-line description. */
function BotCard({ bot, record }: { bot: (typeof BOTS)[number]; record?: { won: number; lost: number; drawn: number } }) {
  const tier = Math.max(
    0,
    LEVELS.findIndex((l) => bot.rating <= l.max),
  );
  return (
    <Link
      href={`/play?bot=${bot.id}`}
      className="tinted group flex flex-col panel p-5 transition-colors hover:border-line-strong"
      style={toneVar("violet")}
    >
      <CardHead icon={BotIcon} title="A good match for you" />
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
      {/* Your score against this bot so far, or the bot ladder level */}
      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
        {(
          [
            ["Won", record?.won ?? 0, "var(--l-best)"],
            ["Drawn", record?.drawn ?? 0, "var(--muted)"],
            ["Lost", record?.lost ?? 0, "var(--l-mistake)"],
          ] as const
        ).map(([k, v, c]) => (
          <div key={k} className="flex flex-col-reverse rounded-lg border border-line bg-surface-2/60 py-2">
            <dt className="text-[12px] text-faint">{k}</dt>
            <dd className="font-mono text-[18px] font-medium" style={{ color: c }}>{v}</dd>
          </div>
        ))}
      </dl>
      <CardCta>
        {/* "Dr. Okafor", not "Dr." */}
        Play {/\.$/.test(bot.name.split(" ")[0]) ? bot.name : bot.name.split(" ")[0]}
      </CardCta>
    </Link>
  );
}

/** A training card's title row: tinted icon, title and an optional small number. */
function CardHead({ icon: Icon, title, note }: { icon: typeof Flame; title: string; note?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="icon-chip">
        <Icon size={17} />
      </span>
      <h3 className="flex-1 text-[16px] font-semibold">{title}</h3>
      {note && <span className="font-mono text-[13px] text-muted">{note}</span>}
    </div>
  );
}

/** The card's call to action, in the card's own colour. */
function CardCta({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-auto pt-5">
      <span className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[14px] font-semibold text-[var(--tone)] transition-colors [background:color-mix(in_srgb,var(--tone)_14%,transparent)] group-hover:[background:color-mix(in_srgb,var(--tone)_22%,transparent)]">
        {children}
        <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-0.5" />
      </span>
    </span>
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
  // Our own marks for each site (no Chess.com or Lichess logos): a puzzle piece, a pawn, a knight
  const [Icon, tone] = site === "Chess.com" ? [PawnIcon, "green" as const] : site === "Lichess" ? [KnightGlyph, "blue" as const] : [Puzzle, "orange" as const];
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <span className="icon-chip" style={toneVar(tone)}>
        <Icon size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium">
          {label}
          {best && (
            <span className="ml-2 text-[12px] font-normal text-gold">best</span>
          )}
        </p>
        <p className="text-[12.5px] font-medium text-muted">{site}</p>
      </div>
      <p className="font-mono text-[20px] font-medium tabular-nums tracking-tight">
        {rating}
      </p>
    </li>
  );
}
