import { Chess } from "chess.js";
import type { Color } from "@/lib/analysis/types";

export interface GameMove {
  /** 0-based half-move index */
  ply: number;
  color: Color;
  san: string;
  uci: string;
  from: string;
  to: string;
  piece: string;
  captured?: string;
  fenBefore: string;
  fenAfter: string;
  /** Seconds left on the mover's clock after the move, if the PGN has clocks. */
  clock?: number;
}

export interface GameRecord {
  headers: Record<string, string>;
  startFen: string;
  moves: GameMove[];
  /** How the game ended on the board (not resignations or time). */
  ending: "checkmate" | "draw" | null;
}

const CLOCK = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/;

export function parseClock(comment: string): number | undefined {
  const m = CLOCK.exec(comment);
  if (!m) return undefined;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

export function parsePgn(pgn: string): GameRecord {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn.trim());
  } catch {
    throw new Error("That doesn't look like a valid PGN. Check that it was copied completely.");
  }
  const history = chess.history({ verbose: true });
  if (history.length === 0) throw new Error("This game has no moves to review.");

  const clocks = new Map<string, number>();
  for (const { fen, comment } of chess.getComments()) {
    const c = parseClock(comment ?? "");
    if (c !== undefined) clocks.set(fen, c);
  }

  const moves: GameMove[] = history.map((m, ply) => ({
    ply,
    color: m.color,
    san: m.san,
    uci: m.lan,
    from: m.from,
    to: m.to,
    piece: m.piece,
    captured: m.captured,
    fenBefore: m.before,
    fenAfter: m.after,
    clock: clocks.get(m.after),
  }));

  return {
    headers: chess.getHeaders(),
    startFen: history[0].before,
    moves,
    ending: chess.isCheckmate() ? "checkmate" : chess.isDraw() ? "draw" : null,
  };
}
