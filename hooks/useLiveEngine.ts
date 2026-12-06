"use client";

import { useEffect, useRef, useState } from "react";
import type { PositionAnalysis } from "@/lib/analysis/types";
import { StockfishEngine } from "@/lib/engine/engine";

/**
 * Analyses one position live with its own Stockfish worker.
 * Pass fen = null to switch it off. Restarts when the position or settings change.
 */
export function useLiveEngine(fen: string | null, depth: number, lines: number) {
  const engine = useRef<StockfishEngine | null>(null);
  const [state, setState] = useState<{ fen: string; result: PositionAnalysis } | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => () => engine.current?.stop(), []);

  useEffect(() => {
    if (!fen) return;
    engine.current ??= new StockfishEngine(lines);
    const eng = engine.current;
    eng.setLines(lines);
    let cancelled = false;
    // Small delay so stepping quickly through moves doesn't start lots of searches
    const timer = setTimeout(async () => {
      setRunning(true);
      try {
        const result = await eng.analyse(fen, depth);
        if (!cancelled) setState({ fen, result });
      } catch {
        // cancelled or engine error: keep the last result
      } finally {
        if (!cancelled) setRunning(false);
      }
    }, 160);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      eng.cancel();
    };
  }, [fen, depth, lines]);

  // Only return results for the position being asked about
  const result = fen && state?.fen === fen ? state.result : null;
  return { result, running: !!fen && (running || !result) };
}

/** The position with the other side to move: what would they do if it were their turn? */
export function nullMoveFen(fen: string): string | null {
  const parts = fen.split(" ");
  parts[1] = parts[1] === "w" ? "b" : "w";
  parts[3] = "-";
  return parts.join(" ");
}
