import type { EngineLine, PositionAnalysis, Score } from "@/lib/analysis/types";

/** Centipawns (White's view) that give White this win %. Inverse of the Lichess formula. */
export function cpForWhiteWin(w: number): number {
  const x = (w - 50) / 50; // = 2/(1+e^-kc) - 1
  return Math.round(-Math.log(2 / (x + 1) - 1) / 0.00368208);
}

export const cp = (value: number): Score => ({ type: "cp", value });
export const mate = (value: number): Score => ({ type: "mate", value });

export function line(score: Score, pv: string[] = ["a2a3"]): EngineLine {
  return { score, pv, depth: 16 };
}

export function pos(...lines: EngineLine[]): PositionAnalysis {
  return { fen: "", lines };
}
