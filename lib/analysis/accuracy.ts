import type { Color } from "./types";

/**
 * Accuracy of a single move (0–100) from how much win % it lost.
 * Lichess formula: https://lichess.org/page/accuracy
 */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const loss = Math.max(0, winBefore - winAfter);
  const raw = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669 + 1; // +1 uncertainty bonus
  return Math.max(0, Math.min(100, raw));
}

function stdev(xs: number[]): number {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
}

/** Move accuracies below this count as this in the harmonic mean, so one blunder can't sink a whole game. */
const HARMONIC_FLOOR = 25;
/** Largest weight a move in a sharp moment gets (Lichess uses 12, which lets one swing dominate). */
const MAX_WEIGHT = 4;

function harmonicMean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.length / xs.reduce((a, x) => a + 1 / Math.max(x, HARMONIC_FLOOR), 0);
}

export interface AccuracyMove {
  color: Color;
  accuracy: number;
}

/**
 * Whole-game accuracy for each player, based on Lichess's method: the average of
 * a volatility-weighted mean and a harmonic mean of the move accuracies. Softened
 * (floor + weight cap) so a single blunder in a clean game reads like Chess.com's
 * ~80, not ~57.
 *
 * @param whiteWinPercents White's win % for every position, starting with the
 *   position before the first move (length = moves.length + 1).
 */
export function gameAccuracy(
  moves: AccuracyMove[],
  whiteWinPercents: number[],
): Record<Color, number | null> {
  const n = moves.length;
  const windowSize = Math.max(2, Math.min(8, Math.floor(n / 10)));
  // One window per move: the win percents leading up to (and including) it.
  const weights = moves.map((_, i) => {
    const end = Math.max(windowSize, i + 2);
    const start = end - windowSize;
    const w = whiteWinPercents.slice(start, Math.min(end, whiteWinPercents.length));
    return Math.max(0.5, Math.min(MAX_WEIGHT, w.length > 1 ? stdev(w) : 0.5));
  });

  const result: Record<Color, number | null> = { w: null, b: null };
  for (const color of ["w", "b"] as Color[]) {
    const idx = moves.map((m, i) => (m.color === color ? i : -1)).filter((i) => i >= 0);
    if (idx.length === 0) continue;
    const accs = idx.map((i) => moves[i].accuracy);
    const ws = idx.map((i) => weights[i]);
    const weighted = accs.reduce((a, x, k) => a + x * ws[k], 0) / ws.reduce((a, b) => a + b, 0);
    result[color] = (weighted + harmonicMean(accs)) / 2;
  }
  return result;
}

/**
 * A rough "you played like a ___" rating from accuracy. This is an estimate:
 * one game is a small sample, and accuracy depends on how sharp the game was.
 */
const RATING_TABLE: [number, number][] = [
  [0, 100],
  [40, 400],
  [50, 700],
  [60, 1000],
  [70, 1350],
  [75, 1550],
  [80, 1750],
  [85, 2000],
  [90, 2300],
  [95, 2650],
  [98, 2900],
  [100, 3100],
];

export function estimateRating(accuracy: number): number {
  const a = Math.max(0, Math.min(100, accuracy));
  for (let i = 1; i < RATING_TABLE.length; i++) {
    const [x1, y1] = RATING_TABLE[i];
    if (a <= x1) {
      const [x0, y0] = RATING_TABLE[i - 1];
      return Math.round((y0 + ((a - x0) / (x1 - x0)) * (y1 - y0)) / 50) * 50;
    }
  }
  return 3100;
}
