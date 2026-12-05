import { moveAccuracy } from "./accuracy";
import type { Color, Label, PositionAnalysis } from "./types";
import { winPercentFor } from "./winPercent";

export interface MoveContext {
  color: Color;
  uci: string;
  /** Engine analysis of the position BEFORE the move (MultiPV 2). */
  before: PositionAnalysis;
  /** Engine analysis of the position AFTER the move; null when the game ended. */
  after: PositionAnalysis | null;
  /** How the game ended after this move, if it did. */
  ending?: "checkmate" | "draw";
  legalMoves: number;
  inBook: boolean;
  /** Label of the opponent's previous move. */
  previousLabel: Label | null;
  /** Did this move sacrifice material? (see isSacrifice) */
  sacrifice: boolean;
  /** Is this just taking back on the square where the opponent just captured? */
  recapture: boolean;
}

export interface Classification {
  label: Label;
  /** Mover's win % if they had played the best move. */
  winBest: number;
  /** Mover's win % after the move they played. */
  winPlayed: number;
  /** Win % lost compared with the best move (never negative). */
  loss: number;
  accuracy: number;
  bestUci: string | null;
}

// Thresholds (win % lost)
export const T = {
  best: 0.6,
  excellent: 2,
  good: 5,
  inaccuracy: 10,
  mistake: 20,
  /** "Great": the next-best move is at least this much worse. */
  greatGap: 15,
  /** "Miss": you were at least this likely to win before your move. */
  missWinning: 65,
  /** Don't award Brilliant when the position was already this winning. */
  brilliantCap: 90,
  /** Brilliant must leave you at least this well off (not losing). */
  brilliantFloor: 45,
} as const;

export function baseLabel(loss: number, isTopMove: boolean): Label {
  if (isTopMove || loss < T.best) return "best";
  if (loss <= T.excellent) return "excellent";
  if (loss <= T.good) return "good";
  if (loss <= T.inaccuracy) return "inaccuracy";
  if (loss <= T.mistake) return "mistake";
  return "blunder";
}

export function classifyMove(ctx: MoveContext): Classification {
  const best = ctx.before.lines[0] ?? null;
  const second = ctx.before.lines[1] ?? null;
  const bestUci = best?.pv[0] ?? null;
  const isTopMove = bestUci === ctx.uci;

  const winBest = best ? winPercentFor(best.score, ctx.color) : 50;
  let winPlayed: number;
  if (ctx.ending === "checkmate") winPlayed = 100;
  else if (ctx.ending === "draw") winPlayed = 50;
  else if (ctx.after?.lines[0]) {
    winPlayed = winPercentFor(ctx.after.lines[0].score, ctx.color);
    // The top move can't lose anything: ignore small depth-to-depth noise.
    if (isTopMove) winPlayed = Math.max(winPlayed, winBest);
  }
  else winPlayed = winBest;

  const loss = Math.max(0, winBest - winPlayed);
  const result = (label: Label): Classification => ({
    label,
    winBest,
    winPlayed,
    loss,
    // Book moves are known theory, so they don't cost accuracy.
    accuracy: label === "book" ? 100 : moveAccuracy(winBest, winPlayed),
    bestUci,
  });

  if (ctx.legalMoves === 1) return result("forced");
  if (ctx.inBook) return result("book");
  if (ctx.ending === "checkmate") return result("best");

  const base = baseLabel(loss, isTopMove);

  // Brilliant: a (near-)best sacrifice that doesn't leave you worse, played
  // when the game wasn't already completely won — unless the sacrifice is the
  // one move that forces mate (the other moves don't).
  const forcesMate = ctx.after?.lines[0]?.score.type === "mate" && winPlayed === 100;
  const onlyMate = forcesMate && !(second?.score.type === "mate" && winPercentFor(second.score, ctx.color) === 100);
  if (
    (base === "best" || base === "excellent") &&
    ctx.sacrifice &&
    winPlayed >= T.brilliantFloor &&
    (winBest < T.brilliantCap || onlyMate)
  ) {
    return result("brilliant");
  }

  // Great: the only good move — every other move is much worse.
  if (
    base === "best" &&
    second &&
    !ctx.recapture &&
    winBest - winPercentFor(second.score, ctx.color) >= T.greatGap
  ) {
    return result("great");
  }

  // Miss: the opponent just erred, you were winning, and you let it slip
  // (but didn't throw the game away — that would be a blunder).
  if (
    (ctx.previousLabel === "mistake" || ctx.previousLabel === "blunder") &&
    winBest >= T.missWinning &&
    loss > T.good &&
    winPlayed >= 30
  ) {
    return result("miss");
  }

  return result(base);
}
