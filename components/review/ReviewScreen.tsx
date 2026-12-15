"use client";

import { RotateCw as ArrowClockwise, ArrowLeft, ArrowRight, Hand, Undo2, BookOpen, ChartColumn as ChartBar, Cpu, Box as Cube, Lightbulb, ListOrdered as ListNumbers, Zap as Lightning, Puzzle as PuzzlePiece, Target } from "lucide-react";
import { Chess } from "chess.js";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board, type BoardInput } from "@/components/board/Board";
import type { BoardArrow } from "@/components/board/Arrow";
import { playSanLine, uciToSan } from "@/lib/analysis/explain";
import { mistakesFrom } from "@/lib/analysis/mistakes";
import { PIECE_VALUE } from "@/lib/analysis/material";
import type { Review, ReviewMove } from "@/lib/analysis/review";
import { biggestMistake, summarize } from "@/lib/analysis/summary";
import type { Color, Label, PositionAnalysis } from "@/lib/analysis/types";
import { winPercentFor } from "@/lib/analysis/winPercent";
import { baseLabel } from "@/lib/analysis/classify";
import { LABEL_NAMES } from "@/lib/analysis/types";
import {
  checkedKing,
  trackPieces,
  type TrackedPiece,
} from "@/lib/board/pieces";
import type { GameRecord } from "@/lib/game/parse";
import { moveSound, play } from "@/lib/sound";
import { prepare, reaction, speak, stopSpeaking, useVoice, warmVoice } from "@/lib/speech";
import { nullMoveFen, useLiveEngine } from "@/hooks/useLiveEngine";
import { CoachCard, type LineKind, type LineState } from "./CoachCard";
import { LabelBadge, labelColor } from "./LabelBadge";
import { Controls } from "./Controls";
import { EnginePanel, TopMoves } from "./EnginePanel";
import { EvalBar } from "./EvalBar";
import { EvalGraph } from "./EvalGraph";
import { MoveList } from "./MoveList";
import { Coach } from "./Coach";
import { PlayerStrip } from "./PlayerStrip";
import { Summary } from "./Summary";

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
  input,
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
  /** Lets you move pieces on the plain game position (starts your own line). */
  input?: BoardInput | null;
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
            className={`board-flat rounded-[14px] p-[5px]`}
            style={{ background: "var(--board-frame)" }}
          >
            <Board
              view3d={tilt}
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
              input={view ? view.input : input}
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
  const [lines, setLines] = useState(3);
  const [threats, setThreats] = useState(false);
  // Both only apply to the ply they were started on, so moving on clears them
  const [retryState, setRetry] = useState<Retry | null>(null);
  const [bestAt, setBestAt] = useState<number | null>(null);
  // An engine line being played out on the board (how a mistake is punished, or the better line)
  const [lineAt, setLineAt] = useState<(LineState & { ply: number; auto: boolean }) | null>(null);
  // Your own moves, played from the position at `ply` (any move on the board starts one)
  const [explore, setExplore] = useState<{ ply: number; ucis: string[] } | null>(null);
  // Engine results for positions in your line, so each move can be judged against the one before
  const [evals, setEvals] = useState<Record<string, PositionAnalysis>>({});
  const [peekFen, setPeekFen] = useState<string | null>(null);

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
  const exploring = explore?.ply === ply && !retry ? explore : null;
  const exploreLine = useMemo(() => {
    if (!exploring) return null;
    const chess = new Chess(fen);
    const fens = [fen];
    const sans: string[] = [];
    for (const u of exploring.ucis) {
      const m = chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      fens.push(m.after);
      sans.push(m.san);
    }
    return { fens, sans, mate: chess.isCheckmate(), over: chess.isGameOver() };
  }, [exploring, fen]);
  const playFen = exploreLine ? exploreLine.fens[exploreLine.fens.length - 1] : fen;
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

  // Kibby reads each comment aloud. The short wait means
  // holding an arrow key doesn't make the coach babble.
  const voice = useVoice();
  useEffect(() => {
    if (!voice.on) return;
    // Like Chess.com's coach: a short spoken line; the longer lesson stays on screen to read
    const line = (p: number) => {
      const m = p > 0 ? review.moves[p - 1] : null;
      return m ? `${reaction(m.label, m.ply)} ${m.explanation}` : summary;
    };
    const t = setTimeout(() => {
      speak(line(ply));
      // Make the next comment now, so pressing Next plays it instantly
      if (ply < review.moves.length) prepare(line(ply + 1));
    }, 150);
    return () => clearTimeout(t);
  }, [ply, review, summary, voice.on]);
  useEffect(() => {
    warmVoice();
    return stopSpeaking;
  }, []);

  // The top moves box: the position you're exploring, else the one the shown move was played from
  // (so the best moves sit next to the move actually played), else the start
  const topFen = exploreLine ? playFen : move ? move.fenBefore : game.startFen;
  const topOver = exploreLine ? exploreLine.over : false;
  const pickLine = (ucis: string[]) => {
    if (exploring) return setExplore({ ply, ucis: [...exploring.ucis, ...ucis] });
    const from = move ? ply - 1 : 0;
    setRetry(null);
    if (from !== ply) step(from);
    setExplore({ ply: from, ucis });
  };
  // Live engine for the top moves, and a second one for threats
  const live = useLiveEngine(topOver ? null : topFen, depth, lines);
  const topResult = live.result?.fen === topFen ? live.result : (move && !exploreLine ? review.positions[ply - 1] : null) ?? null;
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

  // Your own line: Stockfish checks each position you reach
  const exploreFen = exploreLine && !exploreLine.over ? playFen : null;
  const exploreEngine = useLiveEngine(exploreFen, 16, 1);
  useEffect(() => {
    const r = exploreEngine.result;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- caches each finished search by position
    if (r && exploreFen) setEvals((e) => (e[exploreFen] ? e : { ...e, [exploreFen]: r }));
  }, [exploreEngine.result, exploreFen]);
  const evalOf = (f: string) => (f === fen ? (review.positions[ply] ?? evals[f]) : evals[f]);
  let verdict: Label | null = null;
  if (exploring && exploreLine && exploreLine.sans.length) {
    const n = exploreLine.sans.length;
    const before = evalOf(exploreLine.fens[n - 1])?.lines[0];
    const after = evalOf(exploreLine.fens[n])?.lines[0];
    const mover = exploreLine.fens[n - 1].split(" ")[1] as Color;
    if (exploreLine.mate) verdict = "best";
    else if (before && after)
      verdict = baseLabel(
        Math.max(0, winPercentFor(before.score, mover) - winPercentFor(after.score, mover)),
        before.pv[0] === exploring.ucis[n - 1],
      );
  }
  const bestHere = exploreLine && !exploreLine.over ? evalOf(playFen)?.lines[0] : undefined;

  // Any move on the board: start (or extend) your own line from this position
  const freeChess = useMemo(() => new Chess(playFen), [playFen]);
  const freeInput: BoardInput | null = retry
    ? null
    : {
        canMove: (sq) => freeChess.get(sq as never)?.color === freeChess.turn(),
        targets: (sq) => freeChess.moves({ square: sq as never, verbose: true }).map((m) => m.to),
        onMove: (from, to) => {
          let san: string;
          let promo: string | undefined;
          try {
            // shortcut: promotions in your own line always pick a queen
            const m = freeChess.move({ from, to, promotion: "q" });
            san = m.san;
            promo = m.promotion;
            freeChess.undo();
          } catch {
            return;
          }
          play(moveSound(san));
          setPlaying(false);
          setBestAt(null);
          setLineAt(null);
          setExplore((e) => ({ ply, ucis: [...(e?.ply === ply ? e.ucis : []), from + to + (promo ?? "")] }));
        },
      };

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
  if (exploring && exploreLine) {
    const last = exploring.ucis[exploring.ucis.length - 1];
    view = {
      pieces: trackPieces(game.startFen, [...game.moves.slice(0, ply).map((m) => m.uci), ...exploring.ucis]).at(-1)!,
      fen: playFen,
      lastMove: last ? { from: last.slice(0, 2), to: last.slice(2, 4) } : null,
      input: freeInput,
      marks: last && verdict ? [{ square: last.slice(2, 4), color: labelColor(verdict) }] : [],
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
  if (exploring && bestHere && peekFen === playFen)
    arrows.push({ from: bestHere.pv[0].slice(0, 2), to: bestHere.pv[0].slice(2, 4), color: "var(--l-best)" });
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
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {ply === 0 ? (
        <>
          {worst !== null && (
            <button onClick={() => step(worst + 1)} className="btn btn-primary h-11 px-5 text-[14px]">
              Biggest mistake <ArrowRight size={16} />
            </button>
          )}
          <button
            onClick={() => step(1)}
            className={`btn h-11 px-5 text-[14px] ${worst === null ? "btn-primary" : "btn-ghost"}`}
          >
            Start from move 1 <ArrowRight size={16} />
          </button>
          {puzzles > 0 && (
            <Link href="/puzzles/mistakes" className="btn btn-ghost h-11 px-4 text-[14px]">
              <PuzzlePiece size={16} className="text-muted" /> Solve {puzzles} mistake{puzzles === 1 ? "" : "s"} as puzzles
            </Link>
          )}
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
              className="btn btn-primary h-9 px-3 text-[13px]"
            >
              <ArrowClockwise size={16} /> Retry
            </button>
          )}
          {move?.bestUci && move.bestUci !== move.uci && (
            <button
              onClick={() => (play("click"), setBestAt(showBest ? null : ply))}
              aria-pressed={showBest}
              className={`btn h-9 px-3 text-[13px] ${showBest ? "btn-primary" : "btn-ghost"}`}
            >
              <Lightbulb size={16} />{" "}
              {showBest ? "Hide best" : "Show best"}
            </button>
          )}
          <button
            onClick={() => (play("click"), setExplore({ ply, ucis: [] }))}
            className="btn btn-ghost h-9 px-3 text-[13px]"
            title="Move the pieces yourself from here; Stockfish judges each move"
          >
            <Hand size={15} /> Play it yourself
          </button>
          {ply < last && (
            <button
              onClick={() => step(ply + 1)}
              className="btn btn-ghost h-9 px-3 text-[13px]"
            >
              Next <ArrowRight size={15} />
            </button>
          )}
        </>
      )}
    </div>
  );

  const coach = (compact: boolean) =>
    exploring && exploreLine ? (
      <ExploreCard
        startPly={ply}
        sans={exploreLine.sans}
        verdict={verdict}
        thinking={exploreEngine.running && exploreLine.sans.length > 0}
        over={exploreLine.over}
        best={bestHere ? (uciToSan(playFen, bestHere.pv[0]) ?? bestHere.pv[0]) : null}
        peek={peekFen === playFen}
        onPeek={() => setPeekFen(playFen)}
        onUndo={() => setExplore({ ply, ucis: exploring.ucis.slice(0, -1) })}
        onExit={() => setExplore(null)}
      />
    ) : retry && move ? (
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
        className={`pressable grid h-11 flex-1 place-items-center rounded-xl ${tilt ? "bg-primary-soft text-gold" : "text-muted hover:bg-surface-3 hover:text-text"}`}
      >
        <Cube size={19} strokeWidth={tilt ? 2.5 : 2} />
      </button>
    </Controls>
  );

  const report = (
    <div className="space-y-3">
      {review.opening && (
        <p className="flex min-w-0 items-center gap-2 panel bg-surface-2 py-1.5 pl-1.5 pr-3 text-[13px]">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[rgb(180_140_102/0.18)] text-[var(--l-book)]">
            <BookOpen size={16} />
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
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_380px] md:gap-5 xl:grid-cols-[300px_minmax(0,1fr)_400px] xl:gap-5">
      {/* Smaller screens: the way back sits above the board */}
      <button
        onClick={() => (play("click"), onNewGame())}
        className="btn btn-ghost h-9 w-fit px-3 text-[13px] md:col-span-2 xl:hidden"
      >
        <ArrowLeft size={15} /> Back to games
      </button>
      {/* Wide screens: the game report gets its own column, like a scoresheet */}
      <aside className="relative hidden self-stretch xl:block">
        <div className="glass checker-soft absolute inset-0 flex flex-col rounded-xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <button
              onClick={() => (play("click"), onNewGame())}
              className="-ml-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-muted hover:bg-surface-2 hover:text-text"
              title="Back to your games list"
            >
              <ArrowLeft size={14} /> Back to games
            </button>
            {nextKey !== null && (
              <button
                onClick={() => step(nextKey)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[12px] font-semibold text-muted hover:bg-surface-2 hover:text-text"
              >
                <Lightning
                  size={13}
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

      <section className="mx-auto w-full md:max-w-[max(360px,calc(100dvh-7.75rem))]">
        <BoardColumn
          game={game}
          ply={ply}
          flipped={flipped}
          frames={frames}
          whiteWin={
            exploring && bestHere
              ? winPercentFor(bestHere.score, "w")
              : review.whiteWinPercents[retry || showBest ? ply - 1 : ply]
          }
          input={freeInput}
          review={review}
          arrows={arrows}
          animate={animate}
          tilt={tilt}
          view={view}
        />
      </section>

      {/* Phones: controls stay at the bottom of the screen */}
      <div className="sticky bottom-3 z-20 rounded-xl bg-bg/70 backdrop-blur-md md:hidden">
        {controls}
      </div>

      {/* Phones: Kibby talks below the board, so the board never moves when his text changes length */}
      <div className="md:hidden">{coach(true)}</div>

      <aside className="md:relative md:self-stretch">
        <div className="checker-soft quiet-scroll relative flex flex-col gap-3.5 md:absolute md:inset-0 md:overflow-y-auto md:rounded-xl md:border md:border-line md:bg-surface md:p-4 md:pb-0">
          {/* The column scrolls as a whole: Kibby, the top moves, the graph, then the move list with
              room to read it; the controls stay pinned at the bottom */}
          <div className="hidden shrink-0 md:block">{coach(false)}</div>
          <div className="shrink-0">
            <TopMoves
              fen={topFen}
              result={topResult}
              running={live.running || (!topOver && !topResult)}
              played={
                move && !exploreLine
                  ? { uci: move.uci, san: move.san, label: move.label, score: review.positions[ply]?.lines[0]?.score, badge: <LabelBadge label={move.label} size={20} /> }
                  : null
              }
              onPick={pickLine}
            />
          </div>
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
                    className="text-[var(--l-mistake)]"
                  />{" "}
                  Next key moment
                </span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}

          <LayoutGroup>
            <div className="flex rounded-xl bg-surface-2 p-1" role="tablist">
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
                      className="absolute inset-0 rounded-xl bg-surface-3"
                      transition={{
                        type: "spring",
                        duration: 0.32,
                        bounce: 0.12,
                      }}
                    />
                  )}
                  <span className="relative inline-flex items-center justify-center gap-1.5">
                    {t.id === "moves" ? <ListNumbers size={15} /> : t.id === "engine" ? <Cpu size={15} /> : <ChartBar size={15} />}
                    {t.label}
                  </span>
                </button>
              ))}
            </div>
          </LayoutGroup>

          <div
            className="quiet-scroll flex-1 overflow-y-auto md:-mr-2 md:max-h-[340px] md:min-h-[260px] md:shrink-0 md:pr-2"
            role="tabpanel"
          >
            {tab === "overview" && report}
            {tab === "moves" && (
              <MoveList moves={review.moves} ply={ply} onSelect={step} />
            )}
            {tab === "engine" && (
              <EnginePanel
                depth={depth}
                lines={lines}
                onDepth={setDepth}
                onLines={setLines}
                threats={threats}
                onThreats={setThreats}
                threat={threat}
              />
            )}
          </div>

          <div className="sticky bottom-0 -mx-4 hidden bg-surface px-4 pb-4 pt-2 md:block">{controls}</div>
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
        className="min-w-0 flex-1 rounded-xl px-4 py-3"
        style={{
          background: `color-mix(in srgb, ${tone} 11%, var(--surface-2))`,
          border: `1px solid color-mix(in srgb, ${tone} 30%, transparent)`,
        }}
      >
        <p
          className="text-[11px] font-medium"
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
              <ArrowClockwise size={15} /> Try again
            </button>
          )}
          {retry.ok !== true && (
            <button
              onClick={onBest}
              className="btn btn-ghost h-9 px-3.5 text-[13px]"
            >
              <Lightbulb size={15} /> Show best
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

const VERDICT: Partial<Record<Label, string>> = {
  best: "the best move",
  excellent: "an excellent move",
  good: "a good move",
  inaccuracy: "an inaccuracy",
  mistake: "a mistake",
  blunder: "a blunder",
};

/** Your own line: the moves you tried from this point, and how Stockfish rates the last one. */
function ExploreCard({
  startPly,
  sans,
  verdict,
  thinking,
  over,
  best,
  peek,
  onPeek,
  onUndo,
  onExit,
}: {
  startPly: number;
  sans: string[];
  verdict: Label | null;
  thinking: boolean;
  over: boolean;
  best: string | null;
  peek: boolean;
  onPeek: () => void;
  onUndo: () => void;
  onExit: () => void;
}) {
  const tint = verdict ? labelColor(verdict) : "var(--line-strong)";
  return (
    <div
      className="rounded-xl px-4 py-3.5"
      style={{ background: `color-mix(in srgb, ${tint} 7%, var(--surface))`, border: `1px solid color-mix(in srgb, ${tint} 30%, transparent)` }}
    >
      <p className="flex items-center gap-1.5 text-[12px] font-medium text-faint">
        <Hand size={13} /> Your own line, from move {Math.floor(startPly / 2) + 1}
      </p>
      {sans.length === 0 ? (
        <p className="mt-2 text-[14px] leading-relaxed text-muted">Move any piece on the board. Stockfish tells you how good each move is.</p>
      ) : (
        <>
          <p className="mt-2 flex flex-wrap gap-x-1.5 gap-y-0.5 font-mono text-[13px]">
            {sans.map((san, i) => {
              const ply = startPly + i;
              return (
                <span key={i} className={i === sans.length - 1 ? "font-semibold text-text" : "text-muted"}>
                  {ply % 2 === 0 ? `${ply / 2 + 1}.` : i === 0 ? `${Math.floor(ply / 2) + 1}…` : ""}
                  {san}
                </span>
              );
            })}
          </p>
          <div className="mt-3 flex items-center gap-2.5">
            {verdict ? (
              <>
                <LabelBadge label={verdict} size={28} />
                <p className="text-[16px] font-semibold" style={{ color: labelColor(verdict) }}>
                  {sans[sans.length - 1]} is {VERDICT[verdict] ?? LABEL_NAMES[verdict].toLowerCase()}
                </p>
              </>
            ) : (
              <p className="text-[14px] text-muted">{thinking ? "Stockfish is checking your move…" : over ? "Game over." : ""}</p>
            )}
          </div>
        </>
      )}
      {!over && best && (
        <p className="mt-2.5 text-[13.5px] text-muted">
          Best move here:{" "}
          {peek ? (
            <span className="font-mono font-semibold text-[var(--l-best)]">{best}</span>
          ) : (
            <button onClick={onPeek} className="font-semibold text-text underline-offset-4 hover:underline">
              Show it
            </button>
          )}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <button onClick={onUndo} disabled={sans.length === 0} className="btn btn-ghost h-9 px-3 text-[13px]">
          <Undo2 size={15} /> Undo
        </button>
        <button onClick={onExit} className="btn btn-primary h-9 px-3 text-[13px]">
          Back to game
        </button>
      </div>
    </div>
  );
}
