import { Chess } from "chess.js";
import { materialBalance, PIECE_VALUE, playUci } from "./material";
import type { Color, Label, PositionAnalysis } from "./types";

const PIECE_NAME: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

export function uciToSan(fen: string, uci: string): string | null {
  try {
    return playUci(new Chess(fen), uci).san;
  } catch {
    return null;
  }
}

/**
 * Plays a line and reports the material swing for `perspective` once the
 * captures have settled (we stop at the first quiet move after the reply),
 * plus the biggest piece each side took.
 */
function followLine(fen: string, line: string[], perspective: Color, maxPlies = 8) {
  const chess = new Chess(fen);
  const start = materialBalance(chess, perspective);
  let biggestLoss: string | null = null;
  let biggestGain: string | null = null;
  const order = "pnbrq";
  for (let k = 0; k < Math.min(line.length, maxPlies); k++) {
    let m;
    try {
      m = playUci(chess, line[k]);
    } catch {
      break;
    }
    // After the first two moves, stop at the first move that isn't a capture.
    if (k >= 2 && !m.captured) {
      chess.undo();
      break;
    }
    if (m.captured) {
      if (m.color === perspective) {
        if (!biggestGain || order.indexOf(m.captured) > order.indexOf(biggestGain)) biggestGain = m.captured;
      } else if (!biggestLoss || order.indexOf(m.captured) > order.indexOf(biggestLoss)) {
        biggestLoss = m.captured;
      }
    }
  }
  return { swing: materialBalance(chess, perspective) - start, biggestLoss, biggestGain };
}

function mateFor(analysis: PositionAnalysis | null, color: Color): number | null {
  const s = analysis?.lines[0]?.score;
  if (!s || s.type !== "mate") return null;
  const n = color === "w" ? s.value : -s.value;
  return n > 0 ? n : null;
}

export interface ExplainInput {
  san: string;
  uci: string;
  color: Color;
  label: Label;
  fenBefore: string;
  fenAfter: string;
  before: PositionAnalysis;
  after: PositionAnalysis | null;
  bestSan: string | null;
  winBest: number;
  winPlayed: number;
  openingName?: string | null;
  sacrificedPiece?: string | null;
}

/** A short, plain-English explanation of a move for the coach card. */
export function explainMove(i: ExplainInput): string {
  const { san, color, label, bestSan } = i;
  const opp: Color = color === "w" ? "b" : "w";
  const best = bestSan && bestSan !== san ? ` Best was ${bestSan}.` : "";

  if (san.includes("#")) return `${san} is checkmate. Game over!`;

  switch (label) {
    case "forced":
      return `${san} was the only legal move.`;
    case "book":
      return i.openingName
        ? `${san} is a book move. This is the ${i.openingName}.`
        : `${san} is a book move, a well-known opening move.`;
    case "brilliant": {
      const what = i.sacrificedPiece ? `your ${PIECE_NAME[i.sacrificedPiece]}` : "material";
      return `${san} is brilliant! You give up ${what}, but what you get back is worth more.`;
    }
    case "great": {
      const why =
        i.winBest >= 60
          ? "the only move that keeps your advantage"
          : i.winBest >= 40
            ? "the only move that keeps the game balanced"
            : "the only move that keeps you in the game";
      return `${san} is a great move. It's ${why}.`;
    }
    case "best": {
      const mate = mateFor(i.after, color);
      if (mate) return `${san} is the best move. It leads to mate in ${mate}.`;
      if (san.includes("+")) return `${san} is the best move: a strong check.`;
      return `${san} is the best move.`;
    }
    case "excellent":
      return `${san} is excellent. It's nearly as good as the top move.`;
    case "good":
      return `${san} is a good move.${bestSan && bestSan !== san ? ` ${bestSan} was a bit stronger.` : ""}`;
  }

  // Inaccuracy, mistake, miss, blunder: say what went wrong.
  const name = { inaccuracy: "an inaccuracy", mistake: "a mistake", miss: "a miss", blunder: "a blunder" }[
    label
  ];

  if (label === "miss") {
    const bestLine = i.before.lines[0];
    const mate = mateFor(i.before, color);
    if (mate) return `${san} is a miss. You had mate in ${mate} with ${bestSan}.`;
    if (bestLine) {
      const gain = followLine(i.fenBefore, bestLine.pv, color);
      if (gain.swing >= 2 && gain.biggestGain && gain.biggestGain !== "p")
        return `${san} is a miss. ${bestSan} would have won a ${PIECE_NAME[gain.biggestGain]}.`;
    }
    return `${san} is a miss. Your opponent slipped up, and ${bestSan} would have kept you winning.`;
  }

  const oppMate = mateFor(i.after, opp);
  if (oppMate) return `${san} is ${name}. It allows mate in ${oppMate}.${best}`;

  const reply = i.after?.lines[0];
  if (reply) {
    // Play the move and the opponent's best answer, and compare material with
    // before the move, so a fair trade isn't reported as a loss.
    const loss = followLine(i.fenBefore, [i.uci, ...reply.pv], color);
    if (loss.swing <= -2 && loss.biggestLoss && loss.biggestLoss !== "p" && PIECE_VALUE[loss.biggestLoss as "q"] <= 1 - loss.swing)
      return `${san} is ${name}. It loses your ${PIECE_NAME[loss.biggestLoss]}.${best}`;
    if (loss.swing === -1) return `${san} is ${name}. It loses a pawn.${best}`;
    if (loss.swing <= -2) return `${san} is ${name}. It loses material.${best}`;
  }

  if (i.winBest >= 60 && i.winPlayed < 55) return `${san} is ${name}. It throws away your advantage.${best}`;
  if (i.winPlayed < 35 && i.winBest >= 45)
    return `${san} is ${name}. Your opponent now has the upper hand.${best}`;
  if (i.winBest < 35) return `${san} is ${name}. It makes a difficult position even harder.${best}`;
  return `${san} is ${name}. It makes your position worse.${best}`;
}
