import type { Color, EngineLine } from "@/lib/analysis/types";

export interface InfoLine extends EngineLine {
  multipv: number;
}

/**
 * Parses a Stockfish "info" line. Stockfish reports scores from the side to
 * move; we flip them so every score is from White's point of view.
 * Returns null for info lines without a score and principal variation.
 */
export function parseInfo(line: string, sideToMove: Color): InfoLine | null {
  if (!line.startsWith("info ") || !line.includes(" pv ")) return null;
  const tokens = line.split(/\s+/);
  let depth = 0;
  let multipv = 1;
  let scoreType: "cp" | "mate" | null = null;
  let scoreValue = 0;
  let pv: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "depth") depth = Number(tokens[++i]);
    else if (t === "multipv") multipv = Number(tokens[++i]);
    else if (t === "score") {
      scoreType = tokens[++i] as "cp" | "mate";
      scoreValue = Number(tokens[++i]);
      // skip "lowerbound" / "upperbound"
      if (tokens[i + 1] === "lowerbound" || tokens[i + 1] === "upperbound") return null;
    } else if (t === "pv") {
      pv = tokens.slice(i + 1);
      break;
    }
  }
  if (!scoreType || pv.length === 0) return null;
  const sign = sideToMove === "w" ? 1 : -1;
  return {
    depth,
    multipv,
    pv,
    score: { type: scoreType, value: scoreValue * sign },
  };
}

export function sideToMove(fen: string): Color {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}
