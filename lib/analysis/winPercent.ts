import type { Color, Score } from "./types";

/**
 * Lichess's formula: turns centipawns into the chance of winning (0–100),
 * from White's point of view. https://lichess.org/page/accuracy
 */
export function cpToWinPercent(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

/** Win % for White. A forced mate counts as 100% (or 0%). */
export function scoreToWinPercent(score: Score): number {
  if (score.type === "mate") {
    if (score.value === 0) return 50; // shouldn't happen; mate is handled by the caller
    return score.value > 0 ? 100 : 0;
  }
  return cpToWinPercent(score.value);
}

/** Win % from the point of view of `color`. */
export function winPercentFor(score: Score, color: Color): number {
  const w = scoreToWinPercent(score);
  return color === "w" ? w : 100 - w;
}

/** "+1.25", "-0.40", "M3", "-M2" (White's point of view). */
export function formatScore(score: Score): string {
  if (score.type === "mate") return `${score.value < 0 ? "-" : ""}M${Math.abs(score.value)}`;
  const v = score.value / 100;
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}`;
}
