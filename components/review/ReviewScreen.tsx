"use client";

import { LayoutGroup, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Board } from "@/components/board/Board";
import type { BoardArrow } from "@/components/board/Arrow";
import { uciToSan } from "@/lib/analysis/explain";
import { PIECE_VALUE } from "@/lib/analysis/material";
import type { Review } from "@/lib/analysis/review";
import { summarize } from "@/lib/analysis/summary";
import type { Color, Label } from "@/lib/analysis/types";
import { checkedKing, trackPieces, type TrackedPiece } from "@/lib/board/pieces";
import type { GameRecord } from "@/lib/game/parse";
import { nullMoveFen, useLiveEngine } from "@/hooks/useLiveEngine";
import { CoachCard } from "./CoachCard";
import { Controls } from "./Controls";
import { EnginePanel } from "./EnginePanel";
import { EvalBar } from "./EvalBar";
import { EvalGraph } from "./EvalGraph";
import { MoveList } from "./MoveList";
import { PlayerStrip } from "./PlayerStrip";
import { Summary } from "./Summary";

type Tab = "overview" | "moves" | "engine";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "moves", label: "Moves" },
  { id: "engine", label: "Engine" },
];

/** Labels where we draw the engine's better move on the board. */
const SHOW_BEST: Label[] = ["excellent", "good", "inaccuracy", "mistake", "miss", "blunder"];

function material(pieces: TrackedPiece[], color: Color) {
  return pieces.reduce((sum, p) => sum + (p.color === color ? 1 : -1) * PIECE_VALUE[p.type], 0);
}

/** Clock for `color` as of this ply: their most recent clock reading. */
function clockAt(game: GameRecord, ply: number, color: Color): number | undefined {
  for (let i = ply - 1; i >= 0; i--) {
    const m = game.moves[i];
    if (m.color === color && m.clock !== undefined) return m.clock;
  }
  // Before their first move: use the first reading we have
  return game.moves.find((m) => m.color === color)?.clock;
}

/**
 * The board column: player strips, eval bar and board.
 * Used by the review and, without an eval, while analysing.
 */
export function BoardColumn({
  game,
  ply,
  flipped,
  frames,
  whiteWin,
  review,
  arrows = [],
  animate = true,
}: {
  game: GameRecord;
  ply: number;
  flipped: boolean;
  frames: TrackedPiece[][];
  whiteWin?: number;
  review?: Review | null;
  arrows?: BoardArrow[];
  animate?: boolean;
}) {
  const move = ply > 0 ? game.moves[ply - 1] : null;
  const fen = move ? move.fenAfter : game.startFen;
  const pieces = frames[ply];
  const reviewMove = review && ply > 0 ? review.moves[ply - 1] : null;
  const isFinal = ply === game.moves.length;
  const result = isFinal && game.ending ? (game.headers.Result ?? null) : null;
  const toMove: Color = fen.split(" ")[1] === "b" ? "b" : "w";

  const strip = (color: Color) => (
    <PlayerStrip
      name={game.headers[color === "w" ? "White" : "Black"] || (color === "w" ? "White" : "Black")}
      elo={game.headers[color === "w" ? "WhiteElo" : "BlackElo"] || null}
      color={color}
      clock={clockAt(game, ply, color)}
      material={material(pieces, color)}
      toMove={toMove === color && !isFinal}
    />
  );
  const top: Color = flipped ? "w" : "b";
  const bottom: Color = flipped ? "b" : "w";

  return (
    <div className="flex flex-col gap-1.5">
      <div className="pl-8">{strip(top)}</div>
      <div className="flex gap-2">
        <div className="w-6 shrink-0 py-[5px]">
          <EvalBar
            whiteWin={whiteWin ?? 50}
            score={review ? (review.positions[ply]?.lines[0]?.score ?? null) : null}
            flipped={flipped}
            result={result}
          />
        </div>
        {/* Board in a soft bevelled frame */}
        <div
          className="min-w-0 flex-1 rounded-[14px] p-[5px] shadow-[0_1px_0_var(--highlight)_inset,0_30px_60px_-24px_rgb(0_0_0/0.75)]"
          style={{ background: "var(--board-frame)" }}
        >
          <Board
            pieces={pieces}
            flipped={flipped}
            lastMove={move ? { from: move.from, to: move.to } : null}
            badge={reviewMove ? { square: reviewMove.to, label: reviewMove.label, key: `${ply}` } : null}
            arrows={arrows}
            check={checkedKing(fen)}
            animate={animate}
          />
        </div>
      </div>
      <div className="pl-8">{strip(bottom)}</div>
    </div>
  );
}

export function ReviewScreen({
  game,
  review,
  initialFlipped = false,
  onNewGame,
}: {
  game: GameRecord;
  review: Review;
  /** Start from Black's side, e.g. when it's the user's own game as Black. */
  initialFlipped?: boolean;
  onNewGame: () => void;
}) {
  const last = game.moves.length;
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(initialFlipped);
  const [tab, setTab] = useState<Tab>("overview");
  const [playing, setPlaying] = useState(false);
  const [animate, setAnimate] = useState(true);
  const [depth, setDepth] = useState(16);
  const [lines, setLines] = useState(2);
  const [threats, setThreats] = useState(false);

  const frames = useMemo(() => trackPieces(game.startFen, game.moves.map((m) => m.uci)), [game]);
  const summary = useMemo(() => summarize(review, game.headers.Result), [review, game]);

  const go = useCallback((p: number) => setPly(Math.max(0, Math.min(last, p))), [last]);

  const move = ply > 0 ? review.moves[ply - 1] : null;
  const fen = move ? move.fenAfter : game.startFen;
  const gameOver = ply === last && game.ending !== null;

  // Live engine for the Engine tab, and a second one for threats
  const live = useLiveEngine(tab === "engine" && !gameOver ? fen : null, depth, lines);
  const threatFen = threats && !gameOver && !checkedKing(fen) ? nullMoveFen(fen) : null;
  const threatEngine = useLiveEngine(threatFen, 14, 1);
  const threatUci = threatEngine.result?.lines[0]?.pv[0] ?? null;
  const threat = threatFen && threatUci ? { uci: threatUci, san: uciToSan(threatFen, threatUci) ?? threatUci } : null;

  const arrows: BoardArrow[] = [];
  if (move?.bestUci && move.bestUci !== move.uci && SHOW_BEST.includes(move.label))
    arrows.push({ from: move.bestUci.slice(0, 2), to: move.bestUci.slice(2, 4), color: "var(--l-best)" });
  if (threat) arrows.push({ from: threat.uci.slice(0, 2), to: threat.uci.slice(2, 4), color: "var(--l-blunder)" });

  // Autoplay
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setPly((p) => {
        if (p >= last) {
          setPlaying(false);
          return p;
        }
        return p + 1;
      });
    }, 1100);
    return () => clearInterval(t);
  }, [playing, last]);

  // Keyboard: arrows, Home/End, Space, F
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable]")) return;
      // Holding a key down steps quickly: skip the slide so it keeps up
      setAnimate(!e.repeat);
      const keys: Record<string, () => void> = {
        ArrowRight: () => setPly((p) => Math.min(last, p + 1)),
        ArrowLeft: () => setPly((p) => Math.max(0, p - 1)),
        ArrowUp: () => setPly(0),
        Home: () => setPly(0),
        ArrowDown: () => setPly(last),
        End: () => setPly(last),
        " ": () => setPlaying((v) => !v),
        f: () => setFlipped((v) => !v),
      };
      const fn = keys[e.key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    const onKeyUp = () => setAnimate(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [last]);

  const startReview = () => {
    setTab("moves");
    setPly(1);
  };

  const coach = (compact: boolean) => (
    <CoachCard move={move} summary={summary} compact={compact}>
      {ply === 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <button
            onClick={startReview}
            className="pressable rounded-xl bg-primary px-4 py-2.5 text-[14px] font-semibold text-primary-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_8px_20px_-8px_var(--primary)] hover:bg-primary-hover"
          >
            Start review
          </button>
          <button
            onClick={onNewGame}
            className="pressable rounded-xl px-3 py-2.5 text-[14px] text-muted hover:bg-surface-3 hover:text-text"
          >
            New game
          </button>
        </div>
      )}
    </CoachCard>
  );

  const graph = (
    <EvalGraph
      whiteWin={review.whiteWinPercents}
      labels={review.moves.map((m) => m.label)}
      sans={review.moves.map((m) => m.san)}
      ply={ply}
      onSelect={(p) => {
        setAnimate(true);
        go(p);
      }}
    />
  );

  const controls = (
    <Controls
      ply={ply}
      last={last}
      playing={playing}
      onGo={(p) => {
        setAnimate(true);
        go(p);
      }}
      onPlay={() => {
        if (ply === last) setPly(0);
        setPlaying((v) => !v);
      }}
      onFlip={() => setFlipped((v) => !v)}
    />
  );

  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_340px] md:gap-5 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-7">
      {/* Phones: Kibby talks above the board */}
      <div className="md:hidden">{coach(true)}</div>

      <section className="w-full md:max-w-[max(360px,calc(100dvh-7.75rem))] md:justify-self-end">
        <BoardColumn
          game={game}
          ply={ply}
          flipped={flipped}
          frames={frames}
          whiteWin={review.whiteWinPercents[ply]}
          review={review}
          arrows={arrows}
          animate={animate}
        />
      </section>

      {/* Phones: controls stay at the bottom of the screen */}
      <div className="sticky bottom-3 z-20 rounded-2xl bg-bg/70 backdrop-blur-md md:hidden">{controls}</div>

      <aside className="md:relative md:self-stretch">
        <div className="flex flex-col gap-3.5 md:absolute md:inset-0 md:rounded-3xl md:border md:border-line md:bg-surface md:p-4 md:shadow-[var(--shadow)]">
          <div className="hidden md:block">{coach(false)}</div>
          {graph}

          <LayoutGroup>
            <div className="flex rounded-xl bg-surface-2 p-1" role="tablist">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={`relative flex-1 rounded-lg py-1.5 text-[13px] font-semibold transition-colors duration-150 ${
                    tab === t.id ? "text-text" : "text-muted hover:text-text"
                  }`}
                >
                  {tab === t.id && (
                    <motion.span
                      layoutId="tab-pill"
                      className="absolute inset-0 rounded-lg bg-surface-3 shadow-[inset_0_1px_0_var(--highlight),0_2px_6px_-2px_rgb(0_0_0/0.4)]"
                      transition={{ type: "spring", duration: 0.32, bounce: 0.12 }}
                    />
                  )}
                  <span className="relative">{t.label}</span>
                </button>
              ))}
            </div>
          </LayoutGroup>

          <div className="quiet-scroll min-h-0 flex-1 overflow-y-auto md:-mr-2 md:pr-2" role="tabpanel">
            {tab === "overview" && (
              <div className="space-y-3">
                {review.opening && (
                  <p className="flex items-center gap-2 text-[13px] text-muted">
                    <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-faint">
                      {review.opening.eco}
                    </span>
                    {review.opening.name}
                  </p>
                )}
                <Summary review={review} />
              </div>
            )}
            {tab === "moves" && <MoveList moves={review.moves} ply={ply} onSelect={go} />}
            {tab === "engine" && (
              <EnginePanel
                fen={fen}
                result={live.result}
                running={live.running}
                depth={depth}
                lines={lines}
                onDepth={setDepth}
                onLines={setLines}
                threats={threats}
                onThreats={setThreats}
                threat={threat}
                gameOver={gameOver}
              />
            )}
          </div>

          <div className="hidden md:block">{controls}</div>
        </div>
      </aside>
    </div>
  );
}
