import { Chess, type Square } from "chess.js";
import type { Color } from "@/lib/analysis/types";

export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

/** A piece with a stable id, so the board can slide it from square to square. */
export interface TrackedPiece {
  id: string;
  type: PieceType;
  color: Color;
  square: string;
}

/**
 * Piece positions for every ply of a game (index 0 = start position).
 * Ids stay the same as pieces move, so the board can animate them.
 */
export function trackPieces(startFen: string, ucis: string[]): TrackedPiece[][] {
  const chess = new Chess(startFen);
  let current: TrackedPiece[] = [];
  chess.board().forEach((row) =>
    row.forEach((sq) => {
      if (sq) current.push({ id: `${sq.color}${sq.type}-${sq.square}`, type: sq.type, color: sq.color, square: sq.square });
    }),
  );
  const frames = [current];
  for (const uci of ucis) {
    const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    let next = current.map((p) => ({ ...p }));
    // Remove the captured piece (en passant captures on a different square)
    if (m.captured) {
      const capSquare = m.isEnPassant() ? `${m.to[0]}${m.from[1]}` : m.to;
      next = next.filter((p) => p.square !== capSquare);
    }
    const mover = next.find((p) => p.square === m.from)!;
    mover.square = m.to;
    if (m.promotion) mover.type = m.promotion as PieceType;
    if (m.isKingsideCastle() || m.isQueensideCastle()) {
      const rank = m.from[1];
      const [rf, rt] = m.isKingsideCastle() ? ["h", "f"] : ["a", "d"];
      const rook = next.find((p) => p.square === `${rf}${rank}`);
      if (rook) rook.square = `${rt}${rank}`;
    }
    frames.push(next);
    current = next;
  }
  return frames;
}

/** Board coordinates (0–7 from the top-left) for a square. */
export function squareXY(square: string, flipped: boolean): { x: number; y: number } {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  return flipped ? { x: 7 - file, y: rank - 1 } : { x: file, y: 8 - rank };
}

/** Square of the king that is in check in this position, if any. */
export function checkedKing(fen: string): string | null {
  const chess = new Chess(fen);
  if (!chess.inCheck()) return null;
  const turn = chess.turn();
  for (const row of chess.board())
    for (const sq of row) if (sq && sq.type === "k" && sq.color === turn) return sq.square;
  return null;
}

export const isSquare = (s: string): s is Square => /^[a-h][1-8]$/.test(s);
