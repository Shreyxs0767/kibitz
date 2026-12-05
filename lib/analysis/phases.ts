import { Chess } from "chess.js";
import type { Phase } from "./types";

/**
 * Game phases, close to Lichess's "divider":
 * - the middlegame starts when there are 10 or fewer knights/bishops/rooks/queens,
 *   when a back rank has emptied out (pieces developed), or by move 15 at the latest;
 * - the endgame starts at 6 or fewer of those pieces.
 * Phases only move forward.
 */
export function positionPhase(fen: string, ply: number): Phase {
  const chess = new Chess(fen);
  let majorsAndMinors = 0;
  let whiteBack = 0;
  let blackBack = 0;
  const board = chess.board();
  board.forEach((row, r) =>
    row.forEach((sq) => {
      if (!sq) return;
      if (sq.type !== "p" && sq.type !== "k") majorsAndMinors++;
      if (r === 7 && sq.color === "w") whiteBack++;
      if (r === 0 && sq.color === "b") blackBack++;
    }),
  );
  if (majorsAndMinors <= 6) return "endgame";
  if (majorsAndMinors <= 10 || whiteBack < 4 || blackBack < 4 || ply >= 30) return "middlegame";
  return "opening";
}

const ORDER: Phase[] = ["opening", "middlegame", "endgame"];

/** Phase for each move, given the position BEFORE each move. */
export function movePhases(fensBefore: string[]): Phase[] {
  let current = 0;
  return fensBefore.map((fen, ply) => {
    current = Math.max(current, ORDER.indexOf(positionPhase(fen, ply)));
    return ORDER[current];
  });
}
