"use client";

import { ArrowRight, CheckCircle, Circle, Cpu, Crown, Infinity as Unlimited, Lightbulb } from "@phosphor-icons/react";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import type { Label } from "@/lib/analysis/types";
import { LABEL_NAMES } from "@/lib/analysis/types";
import { mistakesFrom } from "@/lib/analysis/mistakes";
import { buildReview, type Review } from "@/lib/analysis/review";
import { readShareHash } from "@/lib/share";
import { HANDOFF_KEY } from "@/lib/handoff";
import { profileStore, recordInsight, saveMistakes, statsStore } from "@/lib/profile";
import { insightFrom } from "@/lib/analysis/weakness";
import { play } from "@/lib/sound";
import { trackPieces } from "@/lib/board/pieces";
import { AnalysisCancelled, analyseGame, DEPTHS, StockfishEngine, type DepthName } from "@/lib/engine/engine";
import { parsePgn, type GameRecord } from "@/lib/game/parse";
import { OPERA_GAME } from "@/lib/game/samples";
import { loadOpeningBook } from "@/lib/openings/book";
import type { Color } from "@/lib/analysis/types";
import { DemoBoard } from "./DemoBoard";
import { LabelBadge } from "./LabelBadge";
import { ImportPanel } from "./ImportPanel";
import { Coach } from "./Coach";
import { BoardColumn, ReviewScreen } from "./ReviewScreen";

type Stage =
  | { kind: "input"; error?: string }
  | { kind: "analysing"; game: GameRecord; flipped: boolean; done: number; total: number }
  | { kind: "ready"; game: GameRecord; flipped: boolean; review: Review; shared?: boolean; ply?: number };

const DEPTH_INFO: Record<DepthName, string> = {
  fast: "Quick look",
  standard: "Recommended",
  deep: "Most accurate, slower",
};
const DEPTH_BARS: Record<DepthName, number> = { fast: 1, standard: 2, deep: 3 };
const SHOWCASE: Label[] = ["brilliant", "great", "best", "inaccuracy", "mistake", "blunder"];

export function ReviewApp() {
  const [stage, setStage] = useState<Stage>({ kind: "input" });
  const [depth, setDepth] = useState<DepthName>("standard");
  const engine = useRef<StockfishEngine | null>(null);
  const abort = useRef<AbortController | null>(null);

  // A game sent from another page (Home's "Analyze", Play's "Review this game")
  const handedOff = useRef(false);
  useEffect(() => {
    if (handedOff.current) return;
    handedOff.current = true;
    // A shared review link: /review#g=…
    if (location.hash.includes("g=")) {
      void readShareHash(location.hash).then((shared) =>
        shared ? start(shared.pgn, shared.side, { shared: true, ply: shared.ply }) : setStage({ kind: "input", error: "That share link is broken or incomplete." }),
      );
      return;
    }
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return;
    sessionStorage.removeItem(HANDOFF_KEY);
    try {
      const { pgn, side } = JSON.parse(raw) as { pgn: string; side: Color | null };
      void start(pgn, side);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on arrival
  }, []);

  async function start(text: string, side: Color | null, opts: { shared?: boolean; ply?: number } = {}) {
    const flipped = side === "b";
    let game: GameRecord;
    try {
      game = parsePgn(text);
    } catch (e) {
      setStage({ kind: "input", error: (e as Error).message });
      return;
    }
    engine.current ??= new StockfishEngine();
    abort.current = new AbortController();
    const total = game.moves.length + (game.ending ? 0 : 1);
    setStage({ kind: "analysing", game, flipped, done: 0, total });
    try {
      const [analyses, book] = await Promise.all([
        analyseGame(engine.current, game, {
          depth: DEPTHS[depth],
          signal: abort.current.signal,
          onProgress: (done, t) => setStage({ kind: "analysing", game, flipped, done, total: t }),
        }),
        loadOpeningBook(),
      ]);
      const review = buildReview(game, analyses, book);
      setStage({ kind: "ready", game, flipped, review, shared: opts.shared, ply: opts.ply });
      play("sparkle");
      // Someone else's shared game isn't yours: don't add it to your puzzles or stats
      if (opts.shared) return;
      // Your own mistakes become puzzles. If we can't tell which side was you, keep both.
      const p = profileStore.get();
      const names = [p.chesscom, p.lichess, p.displayName].filter(Boolean).map((n) => n!.toLowerCase());
      const mine: Color[] = side
        ? [side]
        : (["w", "b"] as Color[]).filter((c) => names.includes((game.headers[c === "w" ? "White" : "Black"] ?? "").toLowerCase()));
      const title = `${game.headers.White ?? "White"} vs ${game.headers.Black ?? "Black"}`;
      saveMistakes(mistakesFrom(review, title, mine.length ? mine : ["w", "b"]));
      // Only games where we know your side count towards the weakness dashboard
      const gameId = [game.headers.White, game.headers.Black, game.headers.Date, game.moves.length, game.moves.at(-1)?.uci].join("|");
      for (const c of mine) recordInsight(insightFrom(review, c, `${gameId}|${c}`, title));
      statsStore.set((s) => ({ ...s, reviews: s.reviews + 1 }));
    } catch (e) {
      setStage(
        e instanceof AnalysisCancelled ? { kind: "input" } : { kind: "input", error: (e as Error).message },
      );
    }
  }

  if (stage.kind === "ready")
    return (
      <div className="flex w-full min-w-0 flex-col">
        {stage.shared && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgb(220_170_72/0.3)] bg-accent-soft px-4 py-3">
            <p className="text-[14px]">
              <span className="font-semibold text-accent">Shared review.</span> Someone sent you this game. Kibby analysed it on your device.
            </p>
            <Link href="/" className="btn btn-gold h-9 px-4 text-[13px]">
              Review your own game <ArrowRight size={14} weight="bold" />
            </Link>
          </div>
        )}
        <ReviewScreen
          game={stage.game}
          review={stage.review}
          initialFlipped={stage.flipped}
          initialPly={stage.ply}
          onNewGame={() => {
            history.replaceState(null, "", "/review");
            setStage({ kind: "input" });
          }}
        />
      </div>
    );

  if (stage.kind === "analysing")
    return <Analysing stage={stage} depth={depth} onCancel={() => abort.current?.abort()} />;

  return (
    <div className="grid w-full items-center gap-12 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16 lg:py-8">
      <div className="min-w-0">
        <p className="rise-in inline-flex items-center gap-1.5 rounded-full bg-[rgb(241_205_118/0.12)] px-3 py-1 text-[12px] font-semibold text-gold shadow-[inset_0_0_0_1px_rgb(241_205_118/0.22)]">
          <Unlimited size={15} weight="bold" /> Unlimited · No daily cap
        </p>
        <h1 className="rise-in mt-4 max-w-[16ch] font-serif text-4xl font-medium leading-[1.05] tracking-tight md:text-[56px]" style={{ animationDelay: "60ms" }}>
          Free Game <em className="text-gold">Review</em>
        </h1>
        <p className="rise-in mt-4 max-w-[52ch] text-[16px] leading-relaxed text-muted" style={{ animationDelay: "120ms" }}>
          Bring a game from Chess.com, Lichess or a PGN. Stockfish 19 checks every move right here on your
          device and Kibby explains each one in plain English. No account, no daily limit.
        </p>

        <div className="rise-in glass relative mt-8 overflow-hidden rounded-[28px] p-4 sm:p-6" style={{ animationDelay: "180ms" }}>
          <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[80%] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(241_205_118/0.16),transparent)]" />
          <div aria-hidden className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[rgb(241_205_118/0.5)] to-transparent" />
          <div className="relative">
          <ImportPanel onReview={(text, side) => start(text, side)} error={stage.error}>
            <fieldset className="border-t border-line pt-5">
              <legend className="sr-only">Depth</legend>
              <p aria-hidden className="mb-2 text-[14px] font-semibold">
                How deep should Stockfish look?
              </p>
              <LayoutGroup id="depth">
                <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1 shadow-[inset_0_2px_6px_rgb(0_0_0/0.22)]">
                  {(Object.keys(DEPTHS) as DepthName[]).map((d) => {
                    const on = depth === d;
                    return (
                      <button
                        type="button"
                        key={d}
                        onClick={() => setDepth(d)}
                        aria-pressed={on}
                        className="pressable relative rounded-xl px-3 py-2.5 text-left"
                      >
                        {on && (
                          <motion.span
                            layoutId="depth-pill"
                            className="absolute inset-0 rounded-xl bg-surface-3 shadow-[inset_0_1px_0_var(--highlight),0_0_0_1px_rgb(241_205_118/0.28)]"
                            transition={{ type: "spring", duration: 0.32, bounce: 0.12 }}
                          />
                        )}
                        <span className="relative flex items-center justify-between gap-2">
                          <span className={`text-[14px] font-semibold capitalize ${on ? "" : "text-muted"}`}>{d}</span>
                          <span aria-hidden className="flex items-end gap-[3px]">
                            {[1, 2, 3].map((b) => (
                              <span
                                key={b}
                                className="w-[4px] rounded-full transition-colors duration-200"
                                style={{ height: 4 + b * 3, background: b <= DEPTH_BARS[d] ? (on ? "#f1cd76" : "var(--muted)") : "var(--line-strong)" }}
                              />
                            ))}
                          </span>
                        </span>
                        <span className="relative mt-0.5 block text-[12px] text-faint">{DEPTH_INFO[d]}</span>
                      </button>
                    );
                  })}
                </div>
              </LayoutGroup>
            </fieldset>
            <button
              type="button"
              onClick={() => start(OPERA_GAME, null)}
              className="pressable group flex w-full items-center gap-3 rounded-2xl bg-surface-2 p-2.5 pr-4 text-left hover:bg-surface-3"
            >
              <FeatureIcon icon={Crown} tone="gold" size={40} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] text-faint">No game handy?</span>
                <span className="block text-[14px] font-semibold text-gold">Try a famous game: Morphy&apos;s Opera Game, 1858</span>
              </span>
              <ArrowRight size={16} weight="bold" className="shrink-0 text-gold transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </ImportPanel>
          </div>
        </div>
      </div>

      <div className="rise-in relative mx-auto w-full max-w-[440px] px-4 pb-8 lg:max-w-[520px]" style={{ animationDelay: "240ms" }}>
        {/* A warm pool of light under the board */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[12%] -z-10 h-[80%] rounded-full bg-[radial-gradient(closest-side,rgb(241_205_118/0.16),transparent)] blur-2xl" />
        <p className="mb-4 ml-auto flex w-fit items-center gap-2 rounded-full border border-line bg-glass px-3 py-1.5 text-[12px] font-semibold text-muted backdrop-blur-xl">
          <Cpu size={15} weight="duotone" className="text-gold" /> Stockfish 19 · runs on your device
        </p>
        <div className="[perspective:1600px]">
          <div className="transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] [transform:rotateY(-12deg)_rotateX(7deg)] hover:[transform:none] motion-reduce:[transform:none]">
            <DemoBoard />
          </div>
        </div>
        <div className="glass mt-14 rounded-2xl p-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-faint">Every move gets a verdict</p>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3">
            {SHOWCASE.map((l) => (
              <span key={l} className="flex items-center gap-2 text-[13px] font-semibold">
                <LabelBadge label={l} size={20} />
                {LABEL_NAMES[l]}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** While Stockfish works, the board plays through the game in step with it. */
/** Kibby's tips while Stockfish works: one per few positions, so they change as the bar fills. */
const KIBBY_TIPS = [
  "Checks, captures, threats. Look at those three before every move and half your blunders disappear.",
  "A knight on the rim is dim. Knights love the centre, where they reach the most squares.",
  "Before you move, ask: what does my opponent want to do next?",
  "Castle early. A king in the middle is a target.",
  "When you're ahead, trade pieces. When you're behind, keep them on.",
  "Rooks belong on open files and on the seventh rank.",
  "In the endgame, your king is a fighting piece. March it to the centre.",
  "Don't take a pawn if it costs you three moves of development.",
];

function Analysing({
  stage,
  depth,
  onCancel,
}: {
  stage: Extract<Stage, { kind: "analysing" }>;
  depth: DepthName;
  onCancel: () => void;
}) {
  const { game, done, total } = stage;
  const frames = useMemo(() => trackPieces(game.startFen, game.moves.map((m) => m.uci)), [game]);
  const ply = Math.min(done, game.moves.length);
  const pct = total ? done / total : 0;
  const cm = game.moves[Math.min(done, game.moves.length - 1)];
  const engineDone = done >= total;
  // Only steps that really happen: the PGN was read and replayed before this screen appeared
  const stages: [string, "done" | "now" | "todo"][] = [
    ["Reading your game", "done"],
    ["Replaying the moves", "done"],
    [`Running Stockfish on every position (${Math.min(done + 1, total)}/${total})`, engineDone ? "done" : "now"],
    ["Detecting mistakes and blunders", engineDone ? "now" : "todo"],
    ["Preparing Kibby's explanations", engineDone ? "now" : "todo"],
  ];
  const current = done < game.moves.length ? `${Math.floor(cm.ply / 2) + 1}${cm.color === "w" ? "." : "…"}${cm.san}` : null;
  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_340px] md:gap-5 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-7">
      <section className="w-full md:max-w-[max(360px,calc(100dvh-7.75rem))] md:justify-self-end">
        <BoardColumn game={game} ply={ply} flipped={stage.flipped} frames={frames} />
      </section>
      <aside className="card rounded-3xl p-5" aria-live="polite">
        <div className="flex items-center gap-3">
          <Coach mood="thinking" size={52} />
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-accent">Analysing · {depth}</p>
            <p className="mt-0.5 text-[18px] font-semibold tracking-tight">Kibby is studying your game</p>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-5">
          <ProgressRing value={pct} />
          <div>
            <p className="font-mono text-[28px] font-semibold leading-none tabular-nums">
              {Math.min(done + 1, total)}
              <span className="text-[16px] text-faint">/{total}</span>
            </p>
            <p className="mt-1.5 text-[13px] text-muted">positions checked</p>
            {current && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2 py-1 font-mono text-[12px] text-muted">
                now: <span className="font-semibold text-text">{current}</span>
              </p>
            )}
          </div>
        </div>

        <ol className="mt-6 space-y-2 text-[14px]">
          {stages.map(([label, state]) => (
            <li key={label} className={`flex items-center gap-2.5 ${state === "todo" ? "text-faint" : state === "now" ? "font-semibold" : "text-muted"}`}>
              {state === "done" ? (
                <CheckCircle size={18} weight="fill" className="shrink-0 text-[var(--l-best)]" />
              ) : state === "now" ? (
                <span className="grid h-[18px] w-[18px] shrink-0 place-items-center">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
                </span>
              ) : (
                <Circle size={18} className="shrink-0" />
              )}
              {label}
            </li>
          ))}
        </ol>

        <p key={Math.floor(done / 8)} className="mt-6 flex gap-2.5 rounded-2xl bg-surface-2 p-3.5 text-[13.5px] leading-relaxed text-text/90 animate-[coach-in_200ms_var(--ease-out)]">
          <Lightbulb size={16} weight="fill" className="mt-0.5 shrink-0 text-gold" />
          <span>
            <span className="font-semibold text-gold">Kibby&apos;s tip: </span>
            {KIBBY_TIPS[Math.floor(done / 8) % KIBBY_TIPS.length]}
          </span>
        </p>

        <p className="mt-4 text-[13px] leading-relaxed text-muted">
          Stockfish 19 runs on your device, so nothing is uploaded and there&apos;s no limit on reviews.
        </p>
        <button
          onClick={onCancel}
          className="pressable mt-5 rounded-xl border border-line px-4 py-2 text-[14px] font-medium text-muted hover:bg-surface-2 hover:text-text"
        >
          Cancel
        </button>
      </aside>
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid h-[92px] w-[92px] shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value)}
          style={{ transition: "stroke-dashoffset 300ms var(--ease-out)", filter: "drop-shadow(0 0 6px var(--accent-soft))" }}
        />
      </svg>
      <span className="relative font-mono text-[15px] font-semibold tabular-nums">{Math.round(value * 100)}%</span>
    </div>
  );
}
