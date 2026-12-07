"use client";

import {
  ArrowClockwise,
  ArrowRight,
  BookOpen,
  ChartBar,
  Cpu,
  Cube,
  Lightbulb,
  ListNumbers,
  Lightning,
  PuzzlePiece,
  Target,
} from "@phosphor-icons/react";
import { Chess } from "chess.js";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board, type BoardInput } from "@/components/board/Board";
import type { BoardArrow } from "@/components/board/Arrow";
import { coachLesson, playSanLine, uciToSan } from "@/lib/analysis/explain";
import { mistakesFrom } from "@/lib/analysis/mistakes";
import { PIECE_VALUE } from "@/lib/analysis/material";
import type { Review, ReviewMove } from "@/lib/analysis/review";
import { biggestMistake, summarize } from "@/lib/analysis/summary";
import type { Color, Label, PositionAnalysis } from "@/lib/analysis/types";
import { winPercentFor } from "@/lib/analysis/winPercent";
import {
  checkedKing,
  trackPieces,
  type TrackedPiece,
} from "@/lib/board/pieces";
import type { GameRecord } from "@/lib/game/parse";
import { moveSound, play } from "@/lib/sound";
import { reaction, speak, stopSpeaking, useVoice, warmVoice } from "@/lib/speech";
import { nullMoveFen, useLiveEngine } from "@/hooks/useLiveEngine";
import { CoachCard, type LineKind, type LineState } from "./CoachCard";
import { Controls } from "./Controls";
import { EnginePanel } from "./EnginePanel";
import { EvalBar } from "./EvalBar";
import { EvalGraph } from "./EvalGraph";
import { MoveList } from "./MoveList";
import { Coach } from "./Coach";
import { PlayerStrip } from "./PlayerStrip";
import { Summary } from "./Summary";
import { ShareButton, ShareLinkButton } from "./ShareCard";

type Tab = "overview" | "moves" | "engine";
const TABS: { id: Tab; label: string; wide?: boolean }[] = [
  // The report has its own column on wide screens
  { id: "overview", label: "Report", wide: false },
  { id: "moves", label: "Moves" },
  { id: "engine", label: "Engine" },
];

/** Labels where we draw the engine's better move on the board. */
const SHOW_BEST: Label[] = [
  "excellent",
  "good",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];
/** Labels worth a second try. */
const RETRY: Label[] = ["inaccuracy", "mistake", "miss", "blunder"];

function material(pieces: TrackedPiece[], color: Color) {
  return pieces.reduce(
    (sum, p) => sum + (p.color === color ? 1 : -1) * PIECE_VALUE[p.type],
    0,
  );
}

/** Clock for `color` as of this ply: their most recent clock reading. */
function clockAt(
  game: GameRecord,
  ply: number,
  color: Color,
): number | undefined {
  for (let i = ply - 1; i >= 0; i--) {
    const m = game.moves[i];
    if (m.color === color && m.clock !== undefined) return m.clock;
  }
  return game.moves.find((m) => m.color === color)?.clock;
}

/** Is `uci` as good as the engine's best move in this position (within 2% win chance)? */
export function isGoodRetry(
  move: Pick<ReviewMove, "bestUci" | "color">,
  pos: PositionAnalysis | null,
  uci: string,
) {
  if (uci === move.bestUci) return true;
  const lines = pos?.lines ?? [];
  const mine = lines.find((l) => l.pv[0] === uci);
  // shortcut: only moves in the saved engine lines can count as correct; a live engine check would accept more
  if (!lines[0] || !mine) return false;
  return (
    winPercentFor(lines[0].score, move.color) -
      winPercentFor(mine.score, move.color) <=
    2
  );
}

/** What the board shows instead of the game position (retry or "show best"). */
interface BoardView {
  pieces: TrackedPiece[];
  fen: string;
  lastMove: { from: string; to: string } | null;
  input?: BoardInput | null;
  marks?: { square: string; color: string }[];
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
  tilt = false,
  view,
}: {
  game: GameRecord;
  ply: number;
  flipped: boolean;
  frames: TrackedPiece[][];
  whiteWin?: number;
  review?: Review | null;
  arrows?: BoardArrow[];
  animate?: boolean;
  tilt?: boolean;
  view?: BoardView | null;
}) {
  const move = ply > 0 ? game.moves[ply - 1] : null;
  const fen = view?.fen ?? (move ? move.fenAfter : game.startFen);
  const pieces = view?.pieces ?? frames[ply];
  const reviewMove = review && ply > 0 && !view ? review.moves[ply - 1] : null;
  const isFinal = ply === game.moves.length;
  const result =
    isFinal && game.ending && !view ? (game.headers.Result ?? null) : null;
  const toMove: Color = fen.split(" ")[1] === "b" ? "b" : "w";

  const strip = (color: Color) => (
    <PlayerStrip
      name={
        game.headers[color === "w" ? "White" : "Black"] ||
        (color === "w" ? "White" : "Black")
      }
      elo={game.headers[color === "w" ? "WhiteElo" : "BlackElo"] || null}
      color={color}
      clock={clockAt(game, ply, color)}
      material={material(pieces, color)}
      toMove={toMove === color && !isFinal}
    />
  );
  const top: Color = flipped ? "w" : "b";
  const bottom: Color = flipped ? "b" : "w";
  const lastMove = view
    ? view.lastMove
    : move
      ? { from: move.from, to: move.to }
      : null;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="pl-8">{strip(top)}</div>
      <div className="flex gap-2">
        <div className="w-6 shrink-0 py-[5px]">
          <EvalBar
            whiteWin={whiteWin ?? 50}
            score={
              review && !view
                ? (review.positions[ply]?.lines[0]?.score ?? null)
                : null
            }
            flipped={flipped}
            result={result}
          />
        </div>
        <div className="board-3d-stage min-w-0 flex-1">
          {/* Board in a soft bevelled frame */}
          <div
            className={`${tilt ? "board-3d" : "board-flat"} rounded-[14px] p-[5px] shadow-[0_1px_0_var(--highlight)_inset,0_30px_60px_-24px_rgb(0_0_0/0.75)]`}
            style={{ background: "var(--board-frame)" }}
          >
            <Board
              pieces={pieces}
              flipped={flipped}
              lastMove={lastMove}
              badge={
                reviewMove
                  ? {
                      square: reviewMove.to,
                      label: reviewMove.label,
                      key: `${ply}`,
                    }
                  : null
              }
              arrows={arrows}
              check={checkedKing(fen)}
              animate={animate}
              input={view?.input}
              marks={view?.marks}
            />
          </div>
        </div>
      </div>
      <div className="pl-8">{strip(bottom)}</div>
    </div>
  );
}

type Retry = { ply: number; tried: string | null; ok: boolean | null };

export function ReviewScreen({
  game,
  review,
  initialFlipped = false,
  initialPly = 0,
  onNewGame,
}: {
  game: GameRecord;
  review: Review;
  /** Start from Black's side, e.g. when it's the user's own game as Black. */
  initialFlipped?: boolean;
  /** Open on this move, e.g. from a shared link. */
  initialPly?: number;
  onNewGame: () => void;
}) {
  const last = game.moves.length;
  const [ply, setPly] = useState(() => Math.min(initialPly, game.moves.length));
  const [flipped, setFlipped] = useState(initialFlipped);
  // On wide screens the report has its own column, so open on the move list
  const [tab, setTab] = useState<Tab>(() =>
    window.matchMedia("(min-width: 1280px)").matches ? "moves" : "overview",
  );
  const [playing, setPlaying] = useState(false);
  const [animate, setAnimate] = useState(true);
  const [tilt, setTilt] = useState(false);
  const [depth, setDepth] = useState(16);
  const [lines, setLines] = useState(2);
  const [threats, setThreats] = useState(false);
  // Both only apply to the ply they were started on, so moving on clears them
  const [retryState, setRetry] = useState<Retry | null>(null);
  const [bestAt, setBestAt] = useState<number | null>(null);
  // An engine line being played out on the board (how a mistake is punished, or the better line)
  const [lineAt, setLineAt] = useState<(LineState & { ply: number; auto: boolean }) | null>(null);

  const frames = useMemo(
    () =>
      trackPieces(
        game.startFen,
        game.moves.map((m) => m.uci),
      ),
    [game],
  );
  const summary = useMemo(
    () => summarize(review, game.headers.Result),
    [review, game],
  );

  const worst = useMemo(() => biggestMistake(review), [review]);
  // Your mistakes are already saved as puzzles (ReviewApp); this counts them for the button
  const puzzles = useMemo(() => mistakesFrom(review, "", [flipped ? "b" : "w"]).length, [review, flipped]);

  const go = useCallback(
    (p: number) => setPly(Math.max(0, Math.min(last, p))),
    [last],
  );

  const move = ply > 0 ? review.moves[ply - 1] : null;
  const retry = retryState?.ply === ply ? retryState : null;
  const showBest = bestAt === ply && !!move?.bestUci && !retry;
  const fen = move ? move.fenAfter : game.startFen;
  const lineMoves = useMemo(
    () =>
      move && {
        reply: playSanLine(move.fenBefore, [move.san, ...(move.replyLine ?? [])]),
        best: playSanLine(move.fenBefore, move.bestLine ?? []),
      },
    [move],
  );
  const activeLine = lineAt?.ply === ply && !retry && !showBest ? lineAt : null;
  const onLine = useCallback(
    (kind: LineKind, step: number) => setLineAt(step < 0 ? null : { ply, kind, step, auto: step === 0 }),
    [ply],
  );
  // "Show on board" plays the line one move at a time
  useEffect(() => {
    if (!activeLine?.auto || !lineMoves || activeLine.step >= lineMoves[activeLine.kind].length) return;
    const t = setTimeout(() => setLineAt((l) => l && { ...l, step: l.step + 1 }), activeLine.step === 0 ? 450 : 950);
    return () => clearTimeout(t);
  }, [activeLine, lineMoves]);
  const gameOver = ply === last && game.ending !== null;
  const nextKey =
    review.keyMoments.map((i) => i + 1).find((p) => p > ply) ?? null;

  // Move sounds as you step through the game
  const prevPly = useRef(ply);
  useEffect(() => {
    const forward = ply > prevPly.current;
    prevPly.current = ply;
    if (ply === 0) return;
    const m = review.moves[ply - 1];
    play(
      forward && (m.label === "brilliant" || m.label === "great")
        ? "sparkle"
        : moveSound(m.san),
    );
  }, [ply, review]);

  // Kibby reads each comment and lesson aloud. The short wait means
  // holding an arrow key doesn't make the coach babble.
  const voice = useVoice();
  useEffect(() => {
    if (!voice.on) return;
    const m = ply > 0 ? review.moves[ply - 1] : null;
    const lesson = m && coachLesson(m);
    const t = setTimeout(() => speak(m ? `${reaction(m.label, m.ply)} ${m.explanation} ${lesson ?? ""}` : summary), 350);
    return () => clearTimeout(t);
  }, [ply, review, summary, voice.on]);
  useEffect(() => {
    warmVoice();
    return stopSpeaking;
  }, []);

  // Live engine for the Engine tab, and a second one for threats
  const live = useLiveEngine(
    tab === "engine" && !gameOver ? fen : null,
    depth,
    lines,
  );
  const threatFen =
    threats && !gameOver && !checkedKing(fen) && !retry
      ? nullMoveFen(fen)
      : null;
  const threatEngine = useLiveEngine(threatFen, 14, 1);
  const threatUci = threatEngine.result?.lines[0]?.pv[0] ?? null;
  const threat =
    threatFen && threatUci
      ? { uci: threatUci, san: uciToSan(threatFen, threatUci) ?? threatUci }
      : null;

  // Retry: the position before the move, and the user gets to play it again
  const retryChess = useMemo(
    () => (retry && move ? new Chess(move.fenBefore) : null),
    [retry, move],
  );
  let view: BoardView | null = null;
  if (retry && move && retryChess) {
    const input: BoardInput | null =
      retry.ok === null
        ? {
            canMove: (sq) => retryChess.get(sq as never)?.color === move.color,
            targets: (sq) =>
              retryChess
                .moves({ square: sq as never, verbose: true })
                .map((m) => m.to),
            onMove: (from, to) => {
              let san: string;
              let uci: string;
              try {
                // shortcut: promotions in a retry always pick a queen
                const m = retryChess.move({ from, to, promotion: "q" });
                san = m.san;
                uci = from + to + (m.promotion ?? "");
                retryChess.undo();
              } catch {
                return;
              }
              const ok = isGoodRetry(move, review.positions[ply - 1], uci);
              play(moveSound(san));
              setTimeout(() => play(ok ? "correct" : "wrong"), 220);
              setRetry({ ply, tried: uci, ok });
            },
          }
        : null;
    const tried = retry.tried;
    view = {
      pieces: tried ? trackPieces(move.fenBefore, [tried])[1] : frames[ply - 1],
      fen: tried
        ? new Chess(move.fenBefore).move({
            from: tried.slice(0, 2),
            to: tried.slice(2, 4),
            promotion: tried[4],
          }).after
        : move.fenBefore,
      lastMove: tried
        ? { from: tried.slice(0, 2), to: tried.slice(2, 4) }
        : null,
      input,
      marks: tried
        ? [
            {
              square: tried.slice(2, 4),
              color: retry.ok ? "var(--l-best)" : "var(--l-blunder)",
            },
          ]
        : [],
    };
  } else if (showBest && move?.bestUci) {
    const b = move.bestUci;
    view = {
      pieces: trackPieces(move.fenBefore, [b])[1],
      fen: new Chess(move.fenBefore).move({
        from: b.slice(0, 2),
        to: b.slice(2, 4),
        promotion: b[4],
      }).after,
      lastMove: { from: b.slice(0, 2), to: b.slice(2, 4) },
      marks: [{ square: b.slice(2, 4), color: "var(--l-best)" }],
    };
  }

  if (!view && activeLine && move && lineMoves) {
    const seq = lineMoves[activeLine.kind];
    const k = Math.min(activeLine.step, seq.length);
    const prev = seq[k - 1];
    view = {
      pieces: trackPieces(move.fenBefore, seq.slice(0, k).map((m) => m.uci))[k],
      fen: prev ? prev.fen : move.fenBefore,
      lastMove: prev ? { from: prev.uci.slice(0, 2), to: prev.uci.slice(2, 4) } : null,
      marks: prev ? [{ square: prev.uci.slice(2, 4), color: activeLine.kind === "best" ? "var(--l-best)" : "var(--l-blunder)" }] : [],
    };
  }
  const lineTone = activeLine?.kind === "best" ? "var(--l-best)" : "var(--l-blunder)";

  const arrows: BoardArrow[] = [];
  // While a line plays: an arrow for the move that comes next
  const nextInLine = activeLine && lineMoves ? lineMoves[activeLine.kind][activeLine.step] : null;
  if (nextInLine) arrows.push({ from: nextInLine.uci.slice(0, 2), to: nextInLine.uci.slice(2, 4), color: lineTone });
  // A bad move: red arrow for the opponent's punishing reply, next to the green better move
  const punish = lineMoves?.reply[1];
  if (!view && punish && move && ["inaccuracy", "mistake", "blunder"].includes(move.label))
    arrows.push({ from: punish.uci.slice(0, 2), to: punish.uci.slice(2, 4), color: "var(--l-blunder)" });
  if (
    !view &&
    move?.bestUci &&
    move.bestUci !== move.uci &&
    SHOW_BEST.includes(move.label)
  )
    arrows.push({
      from: move.bestUci.slice(0, 2),
      to: move.bestUci.slice(2, 4),
      color: "var(--l-best)",
    });
  if (threat && !view)
    arrows.push({
      from: threat.uci.slice(0, 2),
      to: threat.uci.slice(2, 4),
      color: "var(--l-blunder)",
    });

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

  // Keyboard: arrows, Home/End, Space, F (flip), T (3D tilt)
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
        t: () => setTilt((v) => !v),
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

  const step = (p: number) => {
    setAnimate(true);
    setPlaying(false);
    go(p);
  };

  const actions = (
    <div className="mt-3.5 flex flex-wrap items-center gap-2">
      {ply === 0 ? (
        <>
          {worst !== null && (
            <button onClick={() => step(worst + 1)} className="btn btn-gold h-11 px-5 text-[14px]">
              Biggest mistake <ArrowRight size={16} weight="bold" />
            </button>
          )}
          <button
            onClick={() => step(1)}
            className={`btn h-11 px-5 text-[14px] ${worst === null ? "btn-gold" : "btn-ghost"}`}
          >
            Start from move 1 <ArrowRight size={16} weight="bold" />
          </button>
          {puzzles > 0 && (
            <Link href="/puzzles/mistakes" className="btn btn-ghost h-11 px-4 text-[14px]">
              <PuzzlePiece size={16} weight="fill" className="text-gold" /> Solve {puzzles} mistake{puzzles === 1 ? "" : "s"} as puzzles
            </Link>
          )}
          <ShareButton review={review} game={game} side={flipped ? "b" : "w"} />
          <ShareLinkButton game={game} side={flipped ? "b" : "w"} />
          <button
            onClick={onNewGame}
            className="btn btn-ghost h-11 px-4 text-[14px]"
          >
            New game
          </button>
        </>
      ) : (
        <>
          {move && RETRY.includes(move.label) && move.bestUci && (
            <button
              onClick={() => (
                play("click"),
                setRetry({ ply, tried: null, ok: null })
              )}
              className="btn btn-primary h-10 px-4 text-[13.5px]"
            >
              <ArrowClockwise size={16} weight="bold" /> Retry
            </button>
          )}
          {move?.bestUci && move.bestUci !== move.uci && (
            <button
              onClick={() => (play("click"), setBestAt(showBest ? null : ply))}
              aria-pressed={showBest}
              className={`btn h-10 px-4 text-[13.5px] ${showBest ? "btn-gold" : "btn-ghost"}`}
            >
              <Lightbulb size={16} weight="bold" />{" "}
              {showBest ? "Hide best" : "Show best"}
            </button>
          )}
          {move && review.keyMoments.includes(ply - 1) && (
            <ShareLinkButton game={game} side={flipped ? "b" : "w"} ply={ply} label="Share this move" />
          )}
          {ply < last && (
            <button
              onClick={() => step(ply + 1)}
              className="btn btn-ghost h-10 px-4 text-[13.5px]"
            >
              Next <ArrowRight size={15} weight="bold" />
            </button>
          )}
        </>
      )}
    </div>
  );

  const coach = (compact: boolean) =>
    retry && move ? (
      <RetryCard
        move={move}
        retry={retry}
        compact={compact}
        onAgain={() => setRetry({ ply, tried: null, ok: null })}
        onBest={() => (setRetry(null), setBestAt(ply))}
        onDone={() => setRetry(null)}
      />
    ) : (
      <CoachCard move={move} summary={summary} compact={compact} line={activeLine} onLine={onLine}>
        {actions}
      </CoachCard>
    );

  const graph = (
    <EvalGraph
      whiteWin={review.whiteWinPercents}
      labels={review.moves.map((m) => m.label)}
      sans={review.moves.map((m) => m.san)}
      ply={ply}
      onSelect={step}
    />
  );

  const controls = (
    <Controls
      ply={ply}
      last={last}
      playing={playing}
      onGo={step}
      onPlay={() => {
        if (ply === last) setPly(0);
        setPlaying((v) => !v);
      }}
      onFlip={() => setFlipped((v) => !v)}
    >
      <button
        onClick={() => setTilt((v) => !v)}
        aria-pressed={tilt}
        aria-label="3D board (T)"
        title="3D board (T)"
        className={`pressable grid h-11 flex-1 place-items-center rounded-xl ${tilt ? "bg-[rgb(220_170_72/0.16)] text-gold" : "text-muted hover:bg-surface-3 hover:text-text"}`}
      >
        <Cube size={19} weight={tilt ? "fill" : "bold"} />
      </button>
    </Controls>
  );

  const report = (
    <div className="space-y-3">
      {review.opening && (
        <p className="flex min-w-0 items-center gap-2 rounded-2xl border border-line bg-surface-2 py-1.5 pl-1.5 pr-3 text-[13px] shadow-[inset_0_1px_0_var(--highlight)]">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[rgb(180_140_102/0.18)] text-[var(--l-book)]">
            <BookOpen size={16} weight="fill" />
          </span>
          <span className="min-w-0">
            <span className="block font-mono text-[10.5px] font-semibold tracking-[0.08em] text-faint">{review.opening.eco}</span>
            <span className="block truncate font-semibold leading-tight">{review.opening.name}</span>
          </span>
        </p>
      )}
      <Summary review={review} />
    </div>
  );

  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_340px] md:gap-5 xl:grid-cols-[256px_minmax(0,1fr)_350px] xl:gap-5">
      {/* Wide screens: the game report gets its own column, like a scoresheet */}
      <aside className="relative hidden self-stretch xl:block">
        <div className="glass absolute inset-0 flex flex-col rounded-[26px] p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-gold">
              Game report
            </p>
            {nextKey !== null && (
              <button
                onClick={() => step(nextKey)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[12px] font-semibold text-muted hover:bg-surface-2 hover:text-text"
              >
                <Lightning
                  size={13}
                  weight="fill"
                  className="text-[var(--l-mistake)]"
                />{" "}
                Key moment
              </button>
            )}
          </div>
          <div className="quiet-scroll -mr-2 min-h-0 flex-1 overflow-y-auto pr-2">
            {report}
          </div>
        </div>
      </aside>

      {/* Phones: Kibby talks above the board */}
      <div className="md:hidden">{coach(true)}</div>

      <section className="mx-auto w-full md:max-w-[max(360px,calc(100dvh-7.75rem))]">
        <BoardColumn
          game={game}
          ply={ply}
          flipped={flipped}
          frames={frames}
          whiteWin={review.whiteWinPercents[retry || showBest ? ply - 1 : ply]}
          review={review}
          arrows={arrows}
          animate={animate}
          tilt={tilt}
          view={view}
        />
      </section>

      {/* Phones: controls stay at the bottom of the screen */}
      <div className="sticky bottom-3 z-20 rounded-2xl bg-bg/70 backdrop-blur-md md:hidden">
        {controls}
      </div>

      <aside className="md:relative md:self-stretch">
        <div className="flex flex-col gap-3.5 md:absolute md:inset-0 md:rounded-[26px] md:border md:border-line md:bg-surface md:p-4 md:shadow-[var(--shadow)]">
          <div className="hidden md:block">{coach(false)}</div>
          {graph}
          {nextKey !== null && (
            <div className="xl:hidden">
              <button
                onClick={() => step(nextKey)}
                className="btn btn-ghost h-9 w-full justify-between px-3 text-[13px]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Target
                    size={15}
                    weight="bold"
                    className="text-[var(--l-mistake)]"
                  />{" "}
                  Next key moment
                </span>
                <ArrowRight size={14} weight="bold" />
              </button>
            </div>
          )}

          <LayoutGroup>
            <div className="flex rounded-2xl bg-surface-2 p-1 shadow-[inset_0_2px_6px_rgb(0_0_0/0.22)]" role="tablist">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => (tab !== t.id && play("click"), setTab(t.id))}
                  className={`relative flex-1 rounded-xl py-2 text-[13px] font-semibold transition-colors duration-150 ${t.wide === false ? "xl:hidden" : ""} ${
                    tab === t.id ? "text-text" : "text-muted hover:text-text"
                  }`}
                >
                  {tab === t.id && (
                    <motion.span
                      layoutId="tab-pill"
                      className="absolute inset-0 rounded-xl bg-surface-3 shadow-[inset_0_1px_0_var(--highlight),0_0_0_1px_rgb(241_205_118/0.25),0_4px_10px_-4px_rgb(0_0_0/0.5)]"
                      transition={{
                        type: "spring",
                        duration: 0.32,
                        bounce: 0.12,
                      }}
                    />
                  )}
                  <span className="relative inline-flex items-center justify-center gap-1.5">
                    {t.id === "moves" ? <ListNumbers size={15} weight="bold" /> : t.id === "engine" ? <Cpu size={15} weight="bold" /> : <ChartBar size={15} weight="bold" />}
                    {t.label}
                  </span>
                </button>
              ))}
            </div>
          </LayoutGroup>

          <div
            className="quiet-scroll min-h-0 flex-1 overflow-y-auto md:-mr-2 md:pr-2"
            role="tabpanel"
          >
            {tab === "overview" && report}
            {tab === "moves" && (
              <MoveList moves={review.moves} ply={ply} onSelect={step} />
            )}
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

/** Kibby during a retry: find a better move, then right / wrong. */
function RetryCard({
  move,
  retry,
  compact,
  onAgain,
  onBest,
  onDone,
}: {
  move: ReviewMove;
  retry: Retry;
  compact: boolean;
  onAgain: () => void;
  onBest: () => void;
  onDone: () => void;
}) {
  const side = move.color === "w" ? "White" : "Black";
  const tone =
    retry.ok === null
      ? "var(--accent)"
      : retry.ok
        ? "var(--l-best)"
        : "var(--l-blunder)";
  return (
    <div className="flex items-start gap-2.5">
      <div className="pt-1">
        <Coach
          mood={
            retry.ok === null ? "thinking" : retry.ok ? "delighted" : "worried"
          }
          size={compact ? 44 : 58}
        />
      </div>
      <motion.div
        key={String(retry.ok)}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
        className="min-w-0 flex-1 rounded-2xl px-4 py-3"
        style={{
          background: `color-mix(in srgb, ${tone} 11%, var(--surface-2))`,
          border: `1px solid color-mix(in srgb, ${tone} 30%, transparent)`,
        }}
      >
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.08em]"
          style={{ color: tone }}
        >
          {retry.ok === null ? "Your turn" : retry.ok ? "Correct" : "Not quite"}
        </p>
        <p
          className={`mt-1 font-semibold leading-snug tracking-tight ${compact ? "text-[15px]" : "text-[17px]"}`}
        >
          {retry.ok === null
            ? `Find a better move for ${side}.`
            : retry.ok
              ? `Nice, that's the move. ${move.bestSan ?? ""} was best.`
              : "That isn't the best move here."}
        </p>
        <p className="mt-1 text-[13px] text-muted">
          {retry.ok === null
            ? `In the game, ${move.san} was played. Drag or tap a piece.`
            : retry.ok
              ? "You found what the engine found."
              : "Try again, or let Kibby show you."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {retry.ok === false && (
            <button
              onClick={onAgain}
              className="btn btn-primary h-9 px-3.5 text-[13px]"
            >
              <ArrowClockwise size={15} weight="bold" /> Try again
            </button>
          )}
          {retry.ok !== true && (
            <button
              onClick={onBest}
              className="btn btn-ghost h-9 px-3.5 text-[13px]"
            >
              <Lightbulb size={15} weight="bold" /> Show best
            </button>
          )}
          <button
            onClick={onDone}
            className="btn btn-ghost h-9 px-3.5 text-[13px]"
          >
            {retry.ok ? "Back to review" : "Cancel"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
