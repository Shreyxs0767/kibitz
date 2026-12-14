import type { Color } from "./types";

/**
 * How much more a lost win % costs than in Lichess's formula. Fitted so game accuracy
 * matches Chess.com's on 64 reviewed games from 100 to 3200 rating (avg error 5 points, was 9 and always too high).
 */
const LOSS_SCALE = 1.75;

/**
 * Accuracy of a single move (0–100) from how much win % it lost.
 * Lichess's curve (https://lichess.org/page/accuracy), with losses weighted by LOSS_SCALE.
 */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const loss = Math.max(0, winBefore - winAfter) * LOSS_SCALE;
  const raw = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669 + 1; // +1 uncertainty bonus
  return Math.max(0, Math.min(100, raw));
}

/** Move accuracies below this count as this in the harmonic mean, so one total blunder costs points without sinking the whole game. */
const HARMONIC_FLOOR = 20;

export interface AccuracyMove {
  color: Color;
  accuracy: number;
}

/**
 * Whole-game accuracy for each player: 30% the plain mean and 70% the harmonic mean of their
 * move accuracies (the mix that came closest to Chess.com). The harmonic mean is what makes blunders hurt.
 */
export function gameAccuracy(moves: AccuracyMove[]): Record<Color, number | null> {
  const result: Record<Color, number | null> = { w: null, b: null };
  for (const color of ["w", "b"] as Color[]) {
    const accs = moves.filter((m) => m.color === color).map((m) => m.accuracy);
    if (accs.length === 0) continue;
    const mean = accs.reduce((a, x) => a + x, 0) / accs.length;
    const harmonic = accs.length / accs.reduce((a, x) => a + 1 / Math.max(x, HARMONIC_FLOOR), 0);
    result[color] = 0.3 * mean + 0.7 * harmonic;
  }
  return result;
}

/** Look up y for x in a table of [x, y] points, joining the dots in between. */
function lookup(table: [number, number][], x: number): number {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    if (x <= x1) {
      const [x0, y0] = table[i - 1];
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return table[table.length - 1][1];
}

/** Typical game accuracy at each rating: the median Chess.com accuracy in 364 calibration games (Dec 2026). */
const TYPICAL_ACCURACY: [number, number][] = [
  [100, 63],
  [400, 68],
  [800, 74],
  [1200, 75],
  [1600, 78.5],
  [2000, 79.5],
  [2400, 80.5],
  [2800, 81],
  [3200, 85],
];

/** Accuracy → rating when the game has no ratings in it (a pasted PGN, say). */
const RATING_FROM_ACCURACY: [number, number][] = [
  [40, 150],
  [50, 250],
  [60, 400],
  [70, 800],
  [75, 1150],
  [80, 1500],
  [85, 1900],
  [90, 2300],
  [95, 2700],
  [100, 3100],
];

/** Most a single game can move "played like" away from the player's real rating. */
const MAX_SWING = 500;

/**
 * "You played like a ___". With the player's rating, starts from it and moves up or down by how
 * their accuracy compares with what's typical at that rating, by more points per accuracy point
 * the higher the rating, at most MAX_SWING (a 400 with 90% plays like ~800; a 2000 with 90% ~2300).
 * Without a rating, falls back to accuracy alone. Either way it's an estimate from one game.
 */
export function estimateRating(accuracy: number, rating?: number | null): number {
  const a = Math.max(0, Math.min(100, accuracy));
  const round = (r: number) => Math.round(Math.max(100, Math.min(3300, r)) / 50) * 50;
  if (!rating || !Number.isFinite(rating) || rating <= 0) return round(lookup(RATING_FROM_ACCURACY, a));
  const perPoint = 15 + rating / 150;
  const swing = (a - lookup(TYPICAL_ACCURACY, rating)) * perPoint;
  return round(rating + Math.max(-MAX_SWING, Math.min(MAX_SWING, swing)));
}
