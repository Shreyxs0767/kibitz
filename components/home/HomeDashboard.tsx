"use client";

import { ArrowRight, CalendarStar, Crown, Fire, Lightning, LinkSimple, MagnifyingGlass, PuzzlePiece, Robot, Trophy } from "@phosphor-icons/react";
import { Chess } from "chess.js";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { Coach } from "@/components/review/Coach";
import { DemoBoard } from "@/components/review/DemoBoard";
import { OUTCOME, when } from "@/components/review/GameList";
import { labelColor, LabelBadge } from "@/components/review/LabelBadge";
import { KnightGlyph, PawnIcon } from "@/components/shell/PawnIcon";
import { FeatureIcon, ink, TONES } from "@/components/ui/FeatureIcon";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { BotAvatar } from "@/components/play/BotAvatar";
import { fullMoves } from "@/lib/analysis/skills";
import { BOTS, LEVELS } from "@/lib/engine/bots";
import { OPERA_GAME } from "@/lib/game/samples";
import { queueReview } from "@/lib/handoff";
import { fetchChessComGames } from "@/lib/import/chesscom";
import { fetchLichessGames } from "@/lib/import/lichess";
import { fetchChessComPlayer, fetchLichessPlayer, type PlayerCard } from "@/lib/import/players";
import { colorOf, outcomeFor, type GameSummary } from "@/lib/import/types";
import { profileStore, useMistakes, useProfile, useStats } from "@/lib/profile";
import { play } from "@/lib/sound";
import { Onboarding } from "./Onboarding";
import { PlayerComparison } from "./PlayerComparison";
import { SkillProfile } from "./SkillProfile";
import { Weaknesses } from "./Weaknesses";

const ease = [0.23, 1, 0.32, 1] as const;
const rise = (i: number) => ({
  initial: { opacity: 0, y: 18, filter: "blur(4px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  transition: { duration: 0.6, delay: 0.05 + i * 0.06, ease },
});

const noop = () => () => {};
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

function finalFen(pgn: string) {
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    const last = c.history({ verbose: true }).at(-1);
    return { fen: c.fen(), last: last ? { from: last.from, to: last.to } : null };
  } catch {
    return null;
  }
}

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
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
      jobs.push(fetchChessComGames(profile.chesscom, { signal: ctrl.signal, want: 12, maxMonths: 2 }));
      cardJobs.push(fetchChessComPlayer(profile.chesscom, { signal: ctrl.signal }));
    }
    if (profile.lichess) {
      jobs.push(fetchLichessGames(profile.lichess, { signal: ctrl.signal, want: 12 }));
      cardJobs.push(fetchLichessPlayer(profile.lichess, { signal: ctrl.signal }));
    }
    Promise.allSettled(jobs).then((res) => {
      if (ctrl.signal.aborted) return;
      const ok = res.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      const failed = res.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      setGames(ok.sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0)).slice(0, 12));
      setError(ok.length === 0 && failed ? (failed.reason as Error).message : null);
    });
    Promise.allSettled(cardJobs).then((res) => {
      if (!ctrl.signal.aborted) setCards(res.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])));
    });
    return () => ctrl.abort();
  }, [profile.chesscom, profile.lichess]);

  const sideIn = (g: GameSummary) =>
    colorOf(g, g.source === "chesscom" ? profile.chesscom : g.source === "lichess" ? profile.lichess : undefined);

  // Older games for the Last 50 / Last 100 dashboard: same public sources, further back
  const fetchMine = async (want: number, signal: AbortSignal) => {
    const jobs: Promise<GameSummary[]>[] = [];
    if (profile.chesscom) jobs.push(fetchChessComGames(profile.chesscom, { signal, want, maxMonths: 12 }));
    if (profile.lichess) jobs.push(fetchLichessGames(profile.lichess, { signal, want }));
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

  const best = Math.max(0, ...cards.flatMap((c) => c.ratings.map((r) => r.rating)));
  const level = best || { new: 400, casual: 900, club: 1600, online: 1000 }[profile.experience ?? "online"];
  const bot = BOTS.reduce((a, b) => (Math.abs(b.rating - level) < Math.abs(a.rating - level) ? b : a));
  const open = mistakes.filter((m) => !m.solved);

  return (
    <div className="mx-auto w-full max-w-[1240px] space-y-7 py-2 md:py-4">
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

      {/* Greeting */}
      <motion.header {...rise(0)} className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent" suppressHydrationWarning>
            {mounted ? new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" }) : " "}
          </p>
          <h1 className="mt-2 font-serif text-[40px] font-medium leading-[1.02] tracking-tight md:text-[54px]" suppressHydrationWarning>
            {mounted ? greeting() : "Welcome"}
            {mounted && name ? (
              <>
                , <em className="text-accent">{name}</em>.
              </>
            ) : (
              "."
            )}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatPill icon={<MagnifyingGlass size={15} weight="bold" />} label="Reviews" value={stats.reviews} />
          <StatPill icon={<PuzzlePiece size={15} weight="bold" />} label={unrated ? "Starting puzzle rating" : "Puzzle rating"} value={stats.puzzleRating} />
          <StatPill icon={<Fire size={15} weight="fill" />} label="Streak" value={stats.streak} hot={stats.streak > 2} />
        </div>
      </motion.header>

      {/* Featured game + ratings */}
      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <motion.div {...rise(1)}>
          {linked && games?.[0] ? (
            <FeaturedGame game={games[0]} side={sideIn(games[0])} onAnalyze={analyze} />
          ) : (
            <SpotlightCard tilt className="h-full p-6 md:p-8">
              <div className="flex h-full flex-col gap-8 sm:flex-row">
                <div className="flex flex-1 flex-col">
                  <span className="inline-flex self-start rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent">Start here</span>
                  <h2 className="mt-5 font-serif text-[34px] font-medium leading-[1.05] tracking-tight">
                    {linked ? "Loading your latest game…" : "Review your first game."}
                  </h2>
                  <p className="mt-3 max-w-[40ch] text-[15px] leading-relaxed text-muted">
                    Paste or upload any game and Kibby walks you through every move. No account needed. Or try a famous game first to see how it works.
                  </p>
                  <div className="mt-auto flex flex-wrap gap-3 pt-7">
                    <Link href="/review" className="btn btn-gold h-12 px-5 text-[15px]">
                      Review your first game <ArrowRight size={17} weight="bold" />
                    </Link>
                    <button
                      onClick={() => {
                        queueReview(OPERA_GAME, null);
                        router.push("/review");
                      }}
                      className="btn btn-ghost h-12 px-5 text-[15px]"
                    >
                      Try a sample game
                    </button>
                  </div>
                  {!linked && (
                    <button onClick={() => setReopen(true)} className="mt-4 inline-flex items-center gap-1.5 self-start text-left text-[13.5px] font-semibold text-gold hover:underline">
                      <LinkSimple size={15} weight="bold" /> Or link Chess.com / Lichess to see your games here
                    </button>
                  )}
                </div>
                <div className="pointer-events-none mx-auto w-full max-w-[280px] shrink-0">
                  <DemoBoard />
                </div>
              </div>
            </SpotlightCard>
          )}
        </motion.div>

        <motion.div {...rise(2)}>
          <SpotlightCard className="h-full p-6">
            <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[radial-gradient(closest-side,rgb(241_205_118/0.16),transparent)]" />
            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FeatureIcon icon={Trophy} tone="gold" size={38} />
                <h2 className="font-serif text-[22px] font-medium">Your ratings</h2>
              </div>
              <button onClick={() => setReopen(true)} className="btn btn-ghost h-8 px-3 text-[12.5px]">
                {linked ? "Change" : "Link"}
              </button>
            </div>
            <div className="relative mt-5 space-y-2">
              <RatingRow site="Kibitz" label={unrated ? "Puzzles · starting rating" : "Puzzles"} rating={stats.puzzleRating} />
              {cards.flatMap((c) =>
                c.ratings.slice(0, 3).map((r) => (
                  <RatingRow
                    key={`${c.site}${r.label}`}
                    site={c.site === "chesscom" ? "Chess.com" : "Lichess"}
                    label={r.label}
                    rating={r.rating}
                    best={r.rating === best && best > 0}
                  />
                )),
              )}
              {linked && cards.length === 0 && [0, 1, 2].map((i) => <div key={i} className="skeleton h-[52px] rounded-2xl" />)}
              {!linked && (
                <p className="rounded-2xl border border-dashed border-line-strong p-4 text-[14px] leading-relaxed text-muted">
                  Link Chess.com or Lichess to see your ratings here.
                </p>
              )}
            </div>
            <div className="relative mt-4 grid grid-cols-3 gap-2">
              <MiniStat icon={<Robot size={15} weight="fill" />} label="Bot wins" value={stats.bot.won} />
              <MiniStat icon={<PuzzlePiece size={15} weight="fill" />} label="Solved" value={stats.puzzlesSolved} />
              <MiniStat icon={<Lightning size={15} weight="fill" />} label="Best dash" value={stats.bestDash} />
            </div>
          </SpotlightCard>
        </motion.div>
      </div>

      {/* What keeps costing you games, over your last 10/50/100 reviews */}
      <motion.section {...rise(3)}>
        <Weaknesses
          recent={(games ?? []).flatMap((g) => {
            const side = sideIn(g);
            return side ? [{ pgn: g.pgn, side }] : [];
          }).slice(0, 10)}
          fetchMore={linked ? fetchMine : undefined}
        />
      </motion.section>

      {/* Nine skills on one chart, then your win rates next to any player's */}
      <motion.section {...rise(3)}>
        <SkillProfile fetchMore={linked ? fetchMine : undefined} />
      </motion.section>
      {linked && (
        <motion.section {...rise(3)}>
          <PlayerComparison
            accounts={{ chesscom: profile.chesscom, lichess: profile.lichess }}
            rivals={(games ?? []).flatMap((g) => {
              const side = sideIn(g);
              return side && (g.source === "chesscom" || g.source === "lichess") ? [{ site: g.source, name: (side === "w" ? g.black : g.white).name }] : [];
            })}
          />
        </motion.section>
      )}

      {/* Recent games */}
      {linked && (
        <motion.section {...rise(3)}>
          <div className="mb-4 flex items-end justify-between">
            <h2 className="font-serif text-[28px] font-medium tracking-tight">Recent games</h2>
            <Link href="/review" className="inline-flex min-h-10 items-center text-[14px] font-semibold text-muted hover:text-text">
              More in Review →
            </Link>
          </div>
          {error && (
            <p role="alert" className="rounded-2xl border border-line bg-surface p-4 text-[14px] text-[var(--l-mistake)]">
              {error}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {games === null
              ? Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton aspect-[4/5] rounded-[26px]" />)
              : games.slice(1, 9).map((g, i) => <GameCard key={g.id} game={g} side={sideIn(g)} index={i} onAnalyze={analyze} />)}
          </div>
        </motion.section>
      )}

      {/* Training row */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <motion.div {...rise(4)}>
          <DailyPuzzleCard />
        </motion.div>
        <motion.div {...rise(5)}>
          <SpotlightCard href="/puzzles/mistakes" tilt className="group flex h-full flex-col p-6">
            <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[radial-gradient(closest-side,rgb(220_67_76/0.22),transparent)]" />
            <div className="relative flex items-start justify-between">
              <FeatureIcon icon={PuzzlePiece} tone="red" />
              {open.length > 0 && (
                <span className="font-serif text-[40px] font-medium leading-none tabular-nums text-[var(--l-blunder)]">{open.length}</span>
              )}
            </div>
            <h3 className="relative mt-4 font-serif text-[24px] font-medium">Your mistakes</h3>
            <p className="relative mt-1 text-[14px] leading-relaxed text-muted">
              {open.length
                ? `${open.length} position${open.length === 1 ? "" : "s"} from your reviews, waiting to be solved.`
                : "Review a game and its mistakes turn into puzzles here."}
            </p>
            <div className="relative mt-4 space-y-2">
              {open.slice(0, 4).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-2.5 rounded-xl border-l-[3px] bg-surface-2 py-2 pl-2.5 pr-3 text-[13px]"
                  style={{ borderColor: labelColor(m.label) }}
                >
                  <LabelBadge label={m.label} size={18} />
                  <span className="font-mono font-semibold">{m.played}</span>
                  <span className="truncate text-faint">{m.game}</span>
                </div>
              ))}
            </div>
            {mistakes.length > 0 && (
              <div className="relative mt-auto pt-5">
                <p className="mb-2 flex justify-between text-[12px] text-faint">
                  <span>Second chances taken</span>
                  <span className="font-mono tabular-nums text-muted">
                    {mistakes.length - open.length}/{mistakes.length}
                  </span>
                </p>
                {/* One segment per saved mistake: gold once solved, its label's colour while it waits */}
                <div className="flex h-2 gap-[3px]" aria-hidden>
                  {mistakes.slice(0, 24).map((m) => (
                    <span
                      key={m.id}
                      className="flex-1 rounded-full"
                      style={{ background: m.solved ? "#f1cd76" : `color-mix(in srgb, ${labelColor(m.label)} 45%, var(--surface-2))` }}
                    />
                  ))}
                </div>
              </div>
            )}
            <span className="relative inline-flex items-center gap-1.5 pt-5 text-[14px] font-semibold text-accent">
              Train them <ArrowRight size={15} weight="bold" className="transition-transform duration-200 group-hover:translate-x-1" />
            </span>
          </SpotlightCard>
        </motion.div>
        <motion.div {...rise(6)}>
          <BotCard bot={bot} />
        </motion.div>
      </div>
    </div>
  );
}

/** A PGN header's value, if present. */
const header = (pgn: string, key: string) => pgn.match(new RegExp(`\\[${key} "([^"]*)"\\]`))?.[1];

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

const POINTS: Record<string, [string, string]> = { "1-0": ["1", "0"], "0-1": ["0", "1"], "1/2-1/2": ["½", "½"] };

function FeaturedGame({ game, side, onAnalyze }: { game: GameSummary; side: "w" | "b" | null; onAnalyze: (g: GameSummary) => void }) {
  const end = useMemo(() => finalFen(game.pgn), [game.pgn]);
  const outcome = side ? outcomeFor(game.result, side) : null;
  const o = outcome ? OUTCOME[outcome] : null;
  const opp = side === "b" ? game.white : game.black;
  const tint = o?.color ?? "var(--gold)";
  const [wp, bp] = POINTS[game.result] ?? ["", ""];
  // Opponent on top, you at the bottom, like the board
  const rows = [
    { p: side === "b" ? game.white : game.black, color: side === "b" ? "w" : "b", pts: side === "b" ? wp : bp, you: false },
    { p: side === "b" ? game.black : game.white, color: side === "b" ? "b" : "w", pts: side === "b" ? bp : wp, you: !!side },
  ];
  const facts = [
    [game.speed && game.speed[0].toUpperCase() + game.speed.slice(1), timeControl(game.pgn)].filter(Boolean).join(" · "),
    `${fullMoves(game.pgn)} moves`,
    o && howItEnded(game.pgn) ? `${o.label} ${howItEnded(game.pgn)}` : null,
  ].filter(Boolean) as string[];
  return (
    <SpotlightCard tilt className="h-full p-6 md:p-8">
      {/* A glow in the result's colour */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-20 -top-28 h-80 w-80 rounded-full opacity-60"
        style={{ background: `radial-gradient(closest-side, color-mix(in srgb, ${tint} 28%, transparent), transparent)` }}
      />
      <div className="relative flex h-full flex-col gap-8 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-col self-stretch">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3 py-1 text-[12px] font-semibold text-muted">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: tint }} />
              Latest game · {when(game.playedAt)}
            </span>
            {o && (
              <span
                className="rounded-full px-3 py-1 text-[12px] font-bold uppercase tracking-[0.08em]"
                style={{ color: o.color, background: `color-mix(in srgb, ${o.color} 15%, transparent)` }}
              >
                {o.label}
              </span>
            )}
          </div>
          <h2 className="mt-4 font-serif text-[32px] font-medium leading-[1.05] tracking-tight">
            vs <span className="[overflow-wrap:anywhere]">{opp.name}</span>
          </h2>
          {game.opening && <p className="mt-1.5 text-[14.5px] text-muted">{game.opening}</p>}

          <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface-2/70">
            {rows.map((r) => (
              <div key={r.color} className="flex items-center gap-3 px-4 py-2.5 [&+&]:border-t [&+&]:border-line">
                <span
                  className="h-4 w-4 shrink-0 rounded-[5px] border border-line-strong"
                  style={{ background: r.color === "w" ? "#f1ede4" : "#26231f" }}
                  aria-label={r.color === "w" ? "White" : "Black"}
                />
                <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">
                  {r.p.name}
                  {r.you && <span className="ml-2 rounded-md bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-gold">You</span>}
                </span>
                {r.p.rating ? <span className="font-mono text-[13px] text-muted">{r.p.rating}</span> : null}
                <span className="w-6 text-right font-mono text-[15px] font-bold">{r.pts}</span>
              </div>
            ))}
          </div>

          {facts.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {facts.map((f) => (
                <span key={f} className="rounded-lg bg-surface-2 px-2.5 py-1 text-[12px] font-semibold text-muted">
                  {f}
                </span>
              ))}
            </div>
          )}

          <div className="mt-auto flex flex-wrap items-center gap-4 pt-6">
            <button onClick={() => onAnalyze(game)} className="btn btn-gold h-12 px-6 text-[15px]">
              Analyze this game <ArrowRight size={18} weight="bold" />
            </button>
            <span className="flex items-center gap-2 text-[13px] text-faint">
              <Coach mood="thinking" size={28} />
              {outcome === "loss" ? "Where did it turn? I'll find out." : outcome === "win" ? "Let's see what went right." : "I'll find the key moments."}
            </span>
          </div>
        </div>
        {end && (
          <div className="board-3d-stage mx-auto w-full max-w-[280px] shrink-0 px-3 sm:w-[44%]">
            <div className="board-3d">
              <MiniBoard fen={end.fen} flipped={side === "b"} lastMove={end.last} />
            </div>
          </div>
        )}
      </div>
    </SpotlightCard>
  );
}

function GameCard({
  game,
  side,
  index,
  onAnalyze,
}: {
  game: GameSummary;
  side: "w" | "b" | null;
  index: number;
  onAnalyze: (g: GameSummary) => void;
}) {
  const end = useMemo(() => finalFen(game.pgn), [game.pgn]);
  const outcome = side ? outcomeFor(game.result, side) : null;
  const o = outcome ? OUTCOME[outcome] : null;
  const opp = side === "b" ? game.white : game.black;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.05, ease }}
    >
      <SpotlightCard tilt className="group relative flex h-full flex-col overflow-hidden p-0">
        {/* The result colours the card: a glow behind the board and a line along the top */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[60%] opacity-70 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background: `radial-gradient(70% 80% at 50% 0%, color-mix(in srgb, ${o?.color ?? "var(--accent)"} 22%, transparent), transparent)` }}
        />
        <div className="absolute inset-x-6 top-0 h-[2px] rounded-full" style={{ background: o?.color ?? "var(--line-strong)" }} />

        <div className="board-3d-stage relative px-6 pt-6">
          {end && (
            <div className="board-3d transition-transform duration-500 group-hover:-translate-y-1">
              <MiniBoard fen={end.fen} flipped={side === "b"} lastMove={end.last} />
            </div>
          )}
          {o && (
            <span
              className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] backdrop-blur"
              style={{ background: `color-mix(in srgb, ${o.color} 22%, light-dark(rgb(255 255 255 / 0.85), rgb(0 0 0 / 0.5)))`, color: o.color }}
            >
              {o.label}
            </span>
          )}
        </div>

        <div className="relative flex flex-1 flex-col px-4 pb-4">
          <p className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
            {side && <span className={`h-2.5 w-2.5 shrink-0 rounded-full border border-line-strong ${side === "w" ? "bg-[#f3efe4]" : "bg-[#1b1a17]"}`} />}
            <span className="truncate">{[side === "w" ? "White" : side === "b" ? "Black" : null, game.speed, when(game.playedAt)].filter(Boolean).join(" · ")}</span>
          </p>
          <p className="mt-1.5 flex min-w-0 items-baseline gap-2">
            <span className="truncate font-serif text-[21px] font-medium leading-tight">{opp.name}</span>
            {opp.rating ? <span className="shrink-0 font-mono text-[12px] text-muted">{opp.rating}</span> : null}
          </p>
          {game.opening && <p className="mt-0.5 truncate text-[12.5px] text-muted">{game.opening}</p>}
          <div className="mt-auto pt-3.5">
            <button
              onClick={() => onAnalyze(game)}
              className="flex h-10 w-full items-center justify-between rounded-xl border border-line bg-surface-2 px-3.5 text-[13.5px] font-semibold transition-colors hover:border-[rgb(220_170_72/0.45)] hover:text-accent active:scale-[0.98]"
            >
              Review this game
              <ArrowRight size={15} weight="bold" className="transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      </SpotlightCard>
    </motion.div>
  );
}

function DailyPuzzleCard() {
  const [puzzle, setPuzzle] = useState<{ fen: string; rating: number; flipped: boolean; last: { from: string; to: string } | null } | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("https://lichess.org/api/puzzle/daily", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        const c = new Chess();
        for (const san of String(d.game.pgn).split(" ")) c.move(san);
        const last = c.history({ verbose: true }).at(-1);
        setPuzzle({ fen: c.fen(), rating: d.puzzle.rating, flipped: c.turn() === "b", last: last ? { from: last.from, to: last.to } : null });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);
  return (
    <SpotlightCard href="/puzzles/daily" tilt className="group flex h-full flex-col p-6">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(60%_60%_at_50%_75%,rgb(241_205_118/0.14),transparent)]" />
      <div className="relative flex items-start justify-between">
        <FeatureIcon icon={CalendarStar} tone="gold" />
        {puzzle && (
          <span className="rounded-full bg-[rgb(241_205_118/0.12)] px-2.5 py-1 font-mono text-[12px] font-semibold text-gold shadow-[inset_0_0_0_1px_rgb(241_205_118/0.22)]">
            Rated {puzzle.rating}
          </span>
        )}
      </div>
      <h3 className="relative mt-4 font-serif text-[24px] font-medium">Daily puzzle</h3>
      <p className="relative mt-1 flex items-center gap-2 text-[14px] text-muted">
        A fresh one every day, from Lichess.
      </p>
      <div className="board-3d-stage relative mt-3">
        {puzzle ? (
          <div className="board-3d transition-transform duration-500 group-hover:-translate-y-1">
            <MiniBoard fen={puzzle.fen} flipped={puzzle.flipped} lastMove={puzzle.last} />
          </div>
        ) : (
          <div className="skeleton aspect-square rounded-[10px]" />
        )}
      </div>
      <span className="relative mt-auto flex items-center justify-between pt-3 text-[14px] font-semibold text-accent">
        <span className="inline-flex items-center gap-1.5">
          Solve it <ArrowRight size={15} weight="bold" className="transition-transform duration-200 group-hover:translate-x-1" />
        </span>
        {puzzle && (
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-muted">
            <span className={`h-2.5 w-2.5 rounded-full border border-line-strong ${puzzle.flipped ? "bg-[#1b1a17]" : "bg-[#f3efe4]"}`} />
            {puzzle.flipped ? "Black" : "White"} to move
          </span>
        )}
      </span>
    </SpotlightCard>
  );
}

/** The suggested bot, dressed like the Play page's opponent card: a banner in its colours. */
function BotCard({ bot }: { bot: (typeof BOTS)[number] }) {
  const tier = Math.max(0, LEVELS.findIndex((l) => bot.rating <= l.max));
  const strength = Math.max(1, Math.round(bot.rating / 300));
  return (
    <SpotlightCard href={`/play?bot=${bot.id}`} tilt className="group flex h-full flex-col p-0">
      <div className="relative h-28 shrink-0" style={{ background: `radial-gradient(130% 110% at 25% 0%, ${bot.colors[0]}, ${bot.colors[1]})` }}>
        <div
          className="absolute inset-0 opacity-[0.13]"
          style={{ backgroundImage: "repeating-conic-gradient(#000 0 25%, transparent 0 50%)", backgroundSize: "24px 24px" }}
        />
        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[rgb(0_0_0/0.35)] to-transparent" />
        <span className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full bg-[rgb(0_0_0/0.35)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-white backdrop-blur">
          <Robot size={13} weight="fill" /> Play a bot
        </span>
        <span className="absolute right-4 top-4 rounded-full bg-[rgb(0_0_0/0.35)] px-2.5 py-1 font-mono text-[12px] font-semibold text-gold backdrop-blur">
          ≈{bot.rating}
        </span>
      </div>
      <div className="flex flex-1 flex-col px-6 pb-6">
        <BotAvatar bot={bot} size={80} className="-mt-10 ring-4 ring-[var(--surface)] transition-transform duration-300 group-hover:-translate-y-1" />
        <p className="mt-3 text-[12px] font-semibold uppercase tracking-[0.1em] text-faint">A good match for you right now</p>
        <h3 className="mt-1 font-serif text-[26px] font-medium leading-tight">{bot.name}</h3>
        <p className="mt-1 text-[12.5px] font-semibold text-muted">{LEVELS[tier].name}</p>
        <p className="mt-2 line-clamp-2 text-[14px] italic leading-relaxed text-muted">&ldquo;{bot.blurb}&rdquo;</p>
        <div className="mt-4">
          <p className="mb-1.5 flex justify-between text-[12px]">
            <span className="font-semibold text-muted">Strength</span>
            <span className="font-mono text-faint">{strength} / 10</span>
          </p>
          <div className="flex gap-[3px]" aria-hidden>
            {Array.from({ length: 10 }, (_, k) => (
              <span
                key={k}
                className="h-2 flex-1 rounded-full"
                style={{ background: k < strength ? `linear-gradient(180deg, ${bot.colors[0]}, ${bot.colors[1]})` : "var(--surface-2)" }}
              />
            ))}
          </div>
        </div>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[14px] font-semibold text-accent">
          {/* "Dr. Okafor", not "Dr." */}
          Challenge {/\.$/.test(bot.name.split(" ")[0]) ? bot.name : bot.name.split(" ")[0]} <ArrowRight size={15} weight="bold" className="transition-transform duration-200 group-hover:translate-x-1" />
        </span>
      </div>
    </SpotlightCard>
  );
}

function StatPill({ icon, label, value, hot = false }: { icon: React.ReactNode; label: string; value: number; hot?: boolean }) {
  return (
    <span className="glass inline-flex items-center gap-2.5 rounded-2xl py-1.5 pl-1.5 pr-3.5 text-[13px]">
      <span className={`grid h-7 w-7 place-items-center rounded-[9px] ${hot ? "bg-[rgb(238_135_58/0.16)] text-[var(--l-mistake)]" : "bg-[rgb(241_205_118/0.12)] text-accent"}`}>{icon}</span>
      <span className="text-muted">{label}</span>
      <span className="font-mono font-semibold tabular-nums">{value}</span>
    </span>
  );
}

const SITES = {
  Kibitz: { icon: PuzzlePiece, tone: "gold" },
  "Chess.com": { icon: PawnIcon, tone: "green" },
  Lichess: { icon: KnightGlyph, tone: "blue" },
} as const;

/** One rating: the site's tinted icon, the time control, the number, and a thin bar out of 3000. */
function RatingRow({ site, label, rating, best = false }: { site: keyof typeof SITES; label: string; rating: number; best?: boolean }) {
  const { icon: Icon, tone } = SITES[site];
  const [light, dark] = TONES[tone];
  return (
    <div className="relative overflow-hidden rounded-2xl bg-surface-2 py-2.5 pl-2.5 pr-4 shadow-[inset_0_1px_0_var(--highlight)]">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ color: ink(light, dark), background: `color-mix(in srgb, ${dark} 22%, var(--surface-3))` }}>
          <Icon size={19} weight="fill" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] text-faint">{site}</p>
          <p className="flex items-center gap-1.5 text-[14px] font-semibold">
            {label}
            {best && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[rgb(241_205_118/0.14)] px-1.5 py-px text-[10px] font-bold uppercase tracking-[0.06em] text-gold">
                <Crown size={10} weight="fill" /> Best
              </span>
            )}
          </p>
        </div>
        <p className="font-serif text-[26px] font-medium leading-none tabular-nums" style={{ color: site === "Kibitz" ? "var(--gold)" : undefined }}>
          {rating}
        </p>
      </div>
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-line">
        <span className="block h-full rounded-r-full" style={{ width: `${Math.min(100, (rating / 3000) * 100)}%`, background: `linear-gradient(90deg, ${dark}, ${light})` }} />
      </span>
    </div>
  );
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-line px-3 py-2.5">
      <p className="flex items-center gap-1.5 font-mono text-[19px] font-semibold tabular-nums">
        <span className="text-gold">{icon}</span>
        {value}
      </p>
      <p className="mt-0.5 truncate text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint">{label}</p>
    </div>
  );
}

