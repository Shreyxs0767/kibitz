import { Chess } from "chess.js";
import type { OpeningBook } from "@/lib/openings/book";
import type { GameRecord, GameMove } from "@/lib/game/parse";
import { estimateRating, gameAccuracy } from "./accuracy";
import { classifyMove } from "./classify";
import { explainMove, lineToSan, uciToSan } from "./explain";
import { isSacrifice } from "./material";
import { movePhases } from "./phases";
import {
  LABELS,
  type Color,
  type Label,
  type Phase,
  type PositionAnalysis,
  type Score,
} from "./types";
import { scoreToWinPercent } from "./winPercent";

export interface ReviewMove extends GameMove {
  label: Label;
  accuracy: number;
  winBest: number;
  winPlayed: number;
  loss: number;
  bestUci: string | null;
  bestSan: string | null;
  explanation: string;
  /** Evaluation of the position after the move (White's view); null if game over. */
  evalAfter: Score | null;
  phase: Phase;
  /** Bad moves only: how the opponent punishes it, and the line you should have played (SAN, from this move on). */
  replyLine?: string[];
  bestLine?: string[];
}

const BAD: Label[] = ["inaccuracy", "mistake", "miss", "blunder"];

export interface PlayerSummary {
  name: string;
  elo: string | null;
  accuracy: number | null;
  estimatedRating: number | null;
  counts: Record<Label, number>;
  phaseAccuracy: Record<Phase, number | null>;
}

export interface Review {
  moves: ReviewMove[];
  players: Record<Color, PlayerSummary>;
  opening: { eco: string; name: string } | null;
  /** White's win % for each position, starting before the first move. */
  whiteWinPercents: number[];
  /** Indexes into `moves` worth jumping to. */
  keyMoments: number[];
  /** Engine analysis for every position (index 0 = before the first move). */
  positions: (PositionAnalysis | null)[];
}

const KEY_LABELS: Label[] = ["brilliant", "great", "miss", "mistake", "blunder"];

function emptyCounts(): Record<Label, number> {
  return Object.fromEntries(LABELS.map((l) => [l, 0])) as Record<Label, number>;
}

/**
 * Turns a game plus engine analysis into a full review.
 * @param analyses one entry per position: analyses[i] is the position before
 *   move i; analyses[moves.length] is the final position (null if the game is over).
 */
export function buildReview(
  game: GameRecord,
  analyses: (PositionAnalysis | null)[],
  book: OpeningBook | null,
): Review {
  const { moves } = game;
  const phases = movePhases(moves.map((m) => m.fenBefore));

  // White's win % for every position
  const whiteWinPercents = analyses.map((a, i) => {
    if (a?.lines[0]) return scoreToWinPercent(a.lines[0].score);
    if (i === moves.length && game.ending === "checkmate")
      return moves[moves.length - 1].color === "w" ? 100 : 0;
    return 50;
  });

  let opening: Review["opening"] = null;
  let stillInBook = true;
  const reviewed: ReviewMove[] = [];

  moves.forEach((m, i) => {
    const before = analyses[i] ?? { fen: m.fenBefore, lines: [] };
    const isLast = i === moves.length - 1;
    const ending = isLast ? game.ending : null;
    const after = ending ? null : (analyses[i + 1] ?? null);

    const inBook = stillInBook && !!book?.isBook(m.fenAfter);
    if (!inBook) stillInBook = false;
    const named = book?.nameAt(m.fenAfter);
    if (named && inBook) opening = named;

    const prev = moves[i - 1];
    const recapture = !!(prev?.captured && m.captured && prev.to === m.to);
    const replyPv = after?.lines[0]?.pv ?? [];
    const sacrifice = !inBook && isSacrifice(m.fenBefore, m.uci, replyPv);

    const c = classifyMove({
      color: m.color,
      uci: m.uci,
      before,
      after,
      ending: ending ?? undefined,
      legalMoves: new Chess(m.fenBefore).moves().length,
      inBook,
      previousLabel: reviewed[i - 1]?.label ?? null,
      sacrifice,
      recapture,
    });

    const bestSan = c.bestUci ? uciToSan(m.fenBefore, c.bestUci) : null;
    reviewed.push({
      ...m,
      label: c.label,
      accuracy: c.accuracy,
      winBest: c.winBest,
      winPlayed: c.winPlayed,
      loss: c.loss,
      bestUci: c.bestUci,
      bestSan,
      evalAfter: after?.lines[0]?.score ?? null,
      phase: phases[i],
      ...(BAD.includes(c.label) && {
        replyLine: after?.lines[0] ? lineToSan(m.fenAfter, after.lines[0].pv) : [],
        bestLine: before.lines[0] ? lineToSan(m.fenBefore, before.lines[0].pv) : [],
      }),
      explanation: explainMove({
        san: m.san,
        uci: m.uci,
        color: m.color,
        label: c.label,
        fenBefore: m.fenBefore,
        fenAfter: m.fenAfter,
        before,
        after,
        bestSan,
        winBest: c.winBest,
        winPlayed: c.winPlayed,
        openingName: named?.name ?? (inBook ? (opening as Review["opening"])?.name : null),
        sacrificedPiece: c.label === "brilliant" ? m.piece : null,
      }),
    });
  });

  const acc = gameAccuracy(reviewed);
  const players = {} as Record<Color, PlayerSummary>;
  for (const color of ["w", "b"] as Color[]) {
    const mine = reviewed.filter((m) => m.color === color);
    const counts = emptyCounts();
    mine.forEach((m) => counts[m.label]++);
    const phaseAccuracy = {} as Record<Phase, number | null>;
    for (const p of ["opening", "middlegame", "endgame"] as Phase[]) {
      const inPhase = mine.filter((m) => m.phase === p && m.label !== "book");
      phaseAccuracy[p] = inPhase.length
        ? inPhase.reduce((a, m) => a + m.accuracy, 0) / inPhase.length
        : null;
    }
    const a = acc[color];
    const elo = game.headers[color === "w" ? "WhiteElo" : "BlackElo"] || null;
    players[color] = {
      name: game.headers[color === "w" ? "White" : "Black"] || (color === "w" ? "White" : "Black"),
      elo,
      accuracy: a,
      estimatedRating: a === null ? null : estimateRating(a, elo ? Number(elo) : null),
      counts,
      phaseAccuracy,
    };
  }

  const keyMoments = reviewed
    .map((m, i) => {
      const swing = Math.abs(whiteWinPercents[i + 1] - whiteWinPercents[i]);
      return KEY_LABELS.includes(m.label) || swing >= 20 ? i : -1;
    })
    .filter((i) => i >= 0);

  return { moves: reviewed, players, opening, whiteWinPercents, keyMoments, positions: analyses };
}
