import type { Review } from "./review";
import type { Color, Label } from "./types";
import type { SavedMistake } from "@/lib/profile";

const PUZZLE_LABELS: Label[] = ["mistake", "miss", "blunder"];

/**
 * Turns a review's mistakes, misses and blunders into puzzles: the position
 * before the bad move, with the engine's best move as the answer.
 * Only `sides` are used (e.g. just your own moves).
 */
export function mistakesFrom(review: Review, gameTitle: string, sides: Color[], now = Date.now()): SavedMistake[] {
  return review.moves
    .filter((m) => sides.includes(m.color) && PUZZLE_LABELS.includes(m.label) && m.bestUci && m.bestUci !== m.uci)
    .map((m) => ({
      id: `${m.fenBefore}|${m.bestUci}`,
      fen: m.fenBefore,
      best: m.bestUci!,
      played: m.san,
      label: m.label,
      side: m.color,
      game: gameTitle,
      date: now,
    }));
}
