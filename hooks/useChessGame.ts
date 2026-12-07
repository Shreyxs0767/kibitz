"use client";

import { boardPrefs } from "@/lib/boardPrefs";
import { Chess, type Move } from "chess.js";
import { useCallback, useMemo, useState } from "react";
import type { Color } from "@/lib/analysis/types";
import { checkedKing, trackPieces, type PieceType } from "@/lib/board/pieces";
import type { BoardInput } from "@/components/board/Board";
import { moveSound, play } from "@/lib/sound";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const toUci = (m: Move) => `${m.from}${m.to}${m.promotion ?? ""}`;

function replay(startFen: string, ucis: string[]) {
  const chess = new Chess(startFen);
  for (const u of ucis) chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  return chess;
}

/**
 * A playable game: the moves so far, pieces for the board, and helpers to
 * make moves (with sounds and a promotion picker).
 */
export function useChessGame(initialFen = START_FEN) {
  const [startFen, setStartFen] = useState(initialFen);
  const [ucis, setUcis] = useState<string[]>([]);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);

  const chess = useMemo(() => replay(startFen, ucis), [startFen, ucis]);
  const frames = useMemo(() => trackPieces(startFen, ucis), [startFen, ucis]);
  const fen = chess.fen();
  const history = useMemo(() => chess.history({ verbose: true }), [chess]);
  const last = history.at(-1) ?? null;

  /** Plays a move (UCI, e.g. "e7e8q"). Returns the move, or null if illegal. */
  const apply = useCallback(
    (uci: string): Move | null => {
      const c = replay(startFen, ucis);
      let m: Move;
      try {
        m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      } catch {
        return null;
      }
      setUcis((u) => [...u, toUci(m)]);
      play(c.isGameOver() ? "end" : moveSound(m.san));
      return m;
    },
    [startFen, ucis],
  );

  const reset = useCallback((fen = START_FEN, moves: string[] = []) => {
    setStartFen(fen);
    setUcis(moves);
    setPromo(null);
  }, []);

  const undo = useCallback((n = 1) => setUcis((u) => u.slice(0, Math.max(0, u.length - n))), []);

  /** Board input for the side(s) the user controls. `onUserMove` runs after a legal move. */
  const inputFor = useCallback(
    (sides: Color[], onUserMove?: (uci: string, m: Move) => void): BoardInput => ({
      canMove: (sq) => {
        const p = chess.get(sq as never);
        return !!p && p.color === chess.turn() && sides.includes(p.color) && !chess.isGameOver();
      },
      targets: (sq) => chess.moves({ square: sq as never, verbose: true }).map((m) => m.to),
      onMove: (from, to) => {
        const piece = chess.get(from as never);
        if (piece?.type === "p" && (to[1] === "8" || to[1] === "1")) {
          // With "Always promote to queen" on, skip the picker
          if (boardPrefs().autoQueen) {
            const m = apply(from + to + "q");
            if (m) onUserMove?.(toUci(m), m);
            return;
          }
          setPromo({ from, to });
          return;
        }
        const m = apply(from + to);
        if (m) onUserMove?.(toUci(m), m);
      },
    }),
    [chess, apply],
  );

  /** Finishes a pending promotion. */
  const promote = useCallback(
    (piece: PieceType, onUserMove?: (uci: string, m: Move) => void) => {
      if (!promo) return;
      setPromo(null);
      const m = apply(promo.from + promo.to + piece);
      if (m) onUserMove?.(toUci(m), m);
    },
    [promo, apply],
  );

  const pgn = useCallback(
    (headers: Record<string, string> = {}) => {
      const c = replay(startFen, ucis);
      if (startFen !== START_FEN) {
        c.setHeader("SetUp", "1");
        c.setHeader("FEN", startFen);
      }
      for (const [k, v] of Object.entries(headers)) c.setHeader(k, v);
      return c.pgn();
    },
    [startFen, ucis],
  );

  return {
    chess,
    fen,
    ucis,
    startFen,
    pieces: frames[frames.length - 1],
    /** The board after each ply (index 0 = start), for browsing earlier moves. */
    frames,
    lastMove: last ? { from: last.from, to: last.to } : null,
    check: checkedKing(fen),
    turn: chess.turn() as Color,
    history,
    promo,
    apply,
    reset,
    undo,
    inputFor,
    promote,
    cancelPromo: () => setPromo(null),
    pgn,
  };
}
