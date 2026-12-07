import { Chess } from "chess.js";
import { materialBalance, PIECE_VALUE, playUci } from "./material";
import type { Color, Label, Phase, PositionAnalysis } from "./types";
import { isFork } from "./weakness";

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

/** The first `max` moves of an engine line, in SAN (e.g. ["Nf3", "Nc6", "Bb5"]). */
export function lineToSan(fen: string, ucis: string[], max = 4): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const u of ucis.slice(0, max)) {
    try {
      out.push(playUci(chess, u).san);
    } catch {
      break;
    }
  }
  return out;
}

/** Replays SAN moves from `fen`: each move's UCI and the position after it. Stops at the first illegal move. */
export function playSanLine(fen: string, sans: string[]): { uci: string; fen: string }[] {
  const chess = new Chess(fen);
  const out: { uci: string; fen: string }[] = [];
  for (const san of sans) {
    try {
      const m = chess.move(san);
      out.push({ uci: m.from + m.to + (m.promotion ?? ""), fen: chess.fen() });
    } catch {
      break;
    }
  }
  return out;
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

/** The Lichess puzzle theme that trains the skill this mistake was missing. */
export function practiceTheme(m: { label: Label; phase: Phase; explanation: string }): string {
  const e = m.explanation;
  if (/mate/.test(e)) return "mate";
  if (/loses (your|a pawn|material)|would have won/.test(e)) return "hangingPiece";
  if (m.label === "miss" || /throws away your advantage/.test(e)) return "advantage";
  if (/upper hand|difficult position/.test(e)) return "defensiveMove";
  return m.phase;
}

/**
 * The coach's teaching point for a move: the habit or principle behind it,
 * so every review teaches something you can use next game.
 */
export function coachLesson(m: { label: Label; phase: Phase; explanation: string }): string | null {
  const e = m.explanation;
  switch (m.label) {
    case "forced":
      return null;
    case "book":
      return "Opening moves are tried and tested by masters. Learn the idea behind them: fight for the centre, develop knights and bishops, and castle early.";
    case "brilliant":
      return "A sacrifice works when you can see what you get back: a mating attack, checks that win more material, or a crushing position. Calculate it, don't hope.";
    case "great":
      return "Only-moves decide games. When the position is sharp, slow down and compare every check, capture and threat before you choose.";
    case "miss":
      return "After every opponent move, ask: what did that leave undefended? Look for checks, captures and threats first. That's how you spot tactics.";
  }
  if (/allows mate/.test(e))
    return "Before each move, look at every check your opponent could give next. A king with no escape squares is in danger; a small pawn move to give it air can save the game.";
  if (/loses (your|a pawn|material)/.test(e))
    return "Do a blunder check before you move: after my move, what can my opponent capture, and is every piece of mine still defended?";
  if (/throws away your advantage/.test(e))
    return "When you're winning, keep it simple: trade pieces, cover your weak spots and don't rush. Ask what your opponent wants before you attack.";
  const bad = m.label === "inaccuracy" || m.label === "mistake" || m.label === "blunder";
  const phase = {
    opening: bad
      ? "In the opening, avoid moving the same piece twice or grabbing pawns early. Develop a new piece with each move and get your king castled."
      : "Good opening play: every move develops a piece, controls the centre or prepares castling.",
    middlegame: bad
      ? "In the middlegame, find your worst-placed piece and improve it, and always ask what your opponent is planning next."
      : "Strong middlegame play: your pieces work together and point at the same target. Keep looking for checks, captures and threats.",
    endgame: bad
      ? "In the endgame, the king is a fighting piece. Bring it to the centre, and push passed pawns, which grow stronger as they advance."
      : "Good endgame technique: active king, rooks behind passed pawns, and no rush. Every tempo counts here.",
  } as const;
  return phase[m.phase];
}

/**
 * In one sentence, the idea behind the engine's best move: the thing a player
 * should have spotted. `line` is the best line in SAN, starting with that move.
 */
export function bestMoveIdea(fen: string, uci: string, line: string[] = []): string | null {
  const chess = new Chess(fen);
  let move;
  try {
    move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return null;
  }
  const piece = PIECE_NAME[move.piece];
  const mateAt = line.findIndex((san) => san.endsWith("#"));
  if (mateAt >= 0 && mateAt % 2 === 0) return `There was a forced checkmate in ${mateAt / 2 + 1}, starting with ${move.san}.`;
  if (move.san.endsWith("#")) return `${move.san} is checkmate.`;
  if (move.promotion) return `Push the pawn through and make a new ${PIECE_NAME[move.promotion]}.`;
  if (isFork(fen, uci)) return `A fork: your ${piece} attacks two things at once, and only one can be saved.`;
  if (move.captured) {
    const recapture = chess.moves({ verbose: true }).some((m) => m.to === move.to && m.captured);
    return recapture
      ? `Trade on ${move.to}: taking the ${PIECE_NAME[move.captured]} comes out ahead.`
      : `Win the ${PIECE_NAME[move.captured]} on ${move.to}. Nothing can take back.`;
  }
  if (move.isKingsideCastle() || move.isQueensideCastle()) return "Castle and get your king to safety first.";
  // Was the piece that should have moved under attack?
  const them = move.color === "w" ? "b" : "w";
  if (new Chess(fen).isAttacked(move.from, them) && move.piece !== "p") return `Your ${piece} on ${move.from} was under attack. Move it to safety first.`;
  if (move.san.includes("+")) return `${move.san} is a check that takes away your opponent's choices.`;
  return `${move.san} improves your ${piece} and keeps the position under control.`;
}
