import { Chess, type Square } from "chess.js";
import type { PieceType } from "@/lib/board/pieces";
import type { Color } from "./types";

export const PIECE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 } as const;

/** Material of `color` minus the opponent's, in pawns. */
export function materialBalance(chess: Chess, color: Color): number {
  let total = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      total += (sq.color === color ? 1 : -1) * PIECE_VALUE[sq.type];
    }
  }
  return total;
}

const START_COUNT: Record<Exclude<PieceType, "k">, number> = { q: 1, r: 2, b: 2, n: 2, p: 8 };
const CAPTURE_ORDER = ["q", "r", "b", "n", "p"] as const;

/** What each side has captured (from the pieces still on the board) and who is ahead in points. */
export function materialOf(pieces: { type: PieceType; color: Color }[]) {
  const points = { w: 0, b: 0 };
  const left = { w: { q: 0, r: 0, b: 0, n: 0, p: 0, k: 0 }, b: { q: 0, r: 0, b: 0, n: 0, p: 0, k: 0 } };
  for (const p of pieces) {
    points[p.color] += PIECE_VALUE[p.type];
    left[p.color][p.type]++;
  }
  // Pieces of the other colour missing from the board (a promoted pawn can push a count past the start, hence the max)
  const taken = (victim: Color) => CAPTURE_ORDER.flatMap((t) => Array<PieceType>(Math.max(0, START_COUNT[t] - left[victim][t])).fill(t));
  const diff = points.w - points.b;
  return { captured: { w: taken("b"), b: taken("w") }, lead: { w: Math.max(0, diff), b: Math.max(0, -diff) } };
}

export function playUci(chess: Chess, uci: string) {
  return chess.move({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  });
}

/**
 * Did the move give up material on purpose?
 *
 * 1. Along the engine's best continuation (opponent reply + our reply), is
 *    the mover down 2+ pawns of material compared with before the move?
 * 2. Or is the moved piece (knight or bigger) left where the opponent can
 *    take it for free or with a cheaper piece?
 *
 * Simple trades don't count: after a trade the material is level again.
 */
export function isSacrifice(fenBefore: string, uci: string, replyPv: string[]): boolean {
  const chess = new Chess(fenBefore);
  const mover = chess.turn();
  const start = materialBalance(chess, mover);
  const move = playUci(chess, uci);
  const movedValue = PIECE_VALUE[move.promotion ?? move.piece];
  const capturedValue = move.captured ? PIECE_VALUE[move.captured] : 0;

  // (2) static check on the moved piece
  if (movedValue >= 3 && !chess.isCheckmate()) {
    const to = move.to as Square;
    const opp: Color = mover === "w" ? "b" : "w";
    const attackers = chess.attackers(to, opp);
    if (attackers.length > 0 && capturedValue < movedValue) {
      const defended = chess.attackers(to, mover).length > 0;
      const cheapest = Math.min(
        ...attackers.map((sq) => {
          const p = chess.get(sq);
          return p ? PIECE_VALUE[p.type] || 100 : 100; // king attacker: only if undefended
        }),
      );
      if (!defended || cheapest < movedValue) {
        if (!defended || movedValue - cheapest >= 2) return true;
      }
    }
  }

  // (1) follow the engine's continuation for two plies
  for (const reply of replyPv.slice(0, 2)) {
    try {
      playUci(chess, reply);
    } catch {
      return false;
    }
  }
  if (replyPv.length >= 2) return start - materialBalance(chess, mover) >= 2;
  return false;
}
