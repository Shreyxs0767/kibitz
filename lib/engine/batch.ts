import { mistakesFrom } from "@/lib/analysis/mistakes";
import { buildReview } from "@/lib/analysis/review";
import type { Color } from "@/lib/analysis/types";
import { gameKey, insightFrom } from "@/lib/analysis/weakness";
import { parsePgn, type GameRecord } from "@/lib/game/parse";
import { loadOpeningBook } from "@/lib/openings/book";
import { insightsStore, recordInsight, saveMistakes, statsStore } from "@/lib/profile";
import { analyseGame, DEPTHS, StockfishEngine } from "./engine";

export interface RecentGame {
  pgn: string;
  side: Color;
}

export interface BatchProgress {
  game: number; // 1-based, of `games`
  games: number;
  done: number; // positions analysed in this game
  total: number;
}

/** Recent games not already on the weakness dashboard, oldest first, so the newest ends up on top. */
export function gamesToAnalyse(items: RecentGame[]): { game: GameRecord; side: Color }[] {
  const seen = new Set(insightsStore.get().map((g) => g.id));
  const out: { game: GameRecord; side: Color }[] = [];
  for (const { pgn, side } of items) {
    try {
      const game = parsePgn(pgn);
      if (game.moves.length && !seen.has(`${gameKey(game)}|${side}`)) out.push({ game, side });
    } catch {
      // a broken PGN from the site: skip it rather than stop the batch
    }
  }
  return out.reverse();
}

/**
 * Reviews several of your games in a row at fast depth and adds each to the
 * weakness dashboard, your puzzles and your stats. Returns how many were added.
 */
export async function analyseRecent(
  items: RecentGame[],
  { onProgress, signal }: { onProgress?: (p: BatchProgress) => void; signal?: AbortSignal } = {},
): Promise<number> {
  const todo = gamesToAnalyse(items);
  if (!todo.length) return 0;
  const engine = new StockfishEngine();
  try {
    const book = await loadOpeningBook();
    let added = 0;
    for (const [i, { game, side }] of todo.entries()) {
      const analyses = await analyseGame(engine, game, {
        depth: DEPTHS.fast,
        signal,
        onProgress: (done, total) => onProgress?.({ game: i + 1, games: todo.length, done, total }),
      });
      const review = buildReview(game, analyses, book);
      const title = `${game.headers.White ?? "White"} vs ${game.headers.Black ?? "Black"}`;
      saveMistakes(mistakesFrom(review, title, [side]));
      recordInsight(insightFrom(review, side, `${gameKey(game)}|${side}`, title));
      statsStore.set((s) => ({ ...s, reviews: s.reviews + 1 }));
      added++;
    }
    return added;
  } finally {
    engine.stop();
  }
}
