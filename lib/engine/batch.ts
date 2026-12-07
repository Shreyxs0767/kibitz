import { mistakesFrom } from "@/lib/analysis/mistakes";
import { buildReview } from "@/lib/analysis/review";
import type { Color } from "@/lib/analysis/types";
import { gameKey, gamePlayedAt, insightFrom } from "@/lib/analysis/weakness";
import { parsePgn, type GameRecord } from "@/lib/game/parse";
import { loadOpeningBook } from "@/lib/openings/book";
import { insightsStore, recordInsight, saveMistakes, statsStore } from "@/lib/profile";
import { AnalysisCancelled, analyseGame, DEPTHS, StockfishEngine } from "./engine";

export interface RecentGame {
  pgn: string;
  side: Color;
}

export interface BatchProgress {
  /** Games fully analysed. */
  finished: number;
  games: number;
  /** 0 to 1 across the whole batch, counting games still in progress. */
  fraction: number;
  /** Engines running side by side. */
  engines: number;
}

/** Recent games not already on the weakness dashboard. */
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
  return out;
}

/** How many engines to run at once: each is single-threaded, so one per spare CPU core, at most 4 to spare memory. */
export function engineCount(games: number, cores = typeof navigator === "undefined" ? 2 : navigator.hardwareConcurrency || 2): number {
  return Math.max(1, Math.min(4, cores - 1, games));
}

/**
 * Reviews several of your games at fast depth, a few at a time in parallel, and
 * adds each to the weakness dashboard, your puzzles and your stats. Returns how many were added.
 */
export async function analyseRecent(
  items: RecentGame[],
  { onProgress, signal }: { onProgress?: (p: BatchProgress) => void; signal?: AbortSignal } = {},
): Promise<number> {
  const todo = gamesToAnalyse(items);
  if (!todo.length) return 0;
  // One engine failing stops the others too
  const ctrl = new AbortController();
  const stopAll = () => ctrl.abort();
  signal?.addEventListener("abort", stopAll);
  const engines = engineCount(todo.length);
  const live = new Map<number, number>(); // game index → share of it done
  let next = 0;
  let added = 0;
  const report = () => {
    const partial = [...live.values()].reduce((a, b) => a + b, 0);
    onProgress?.({ finished: added, games: todo.length, fraction: (added + partial) / todo.length, engines });
  };

  try {
    if (signal?.aborted) throw new AnalysisCancelled();
    const book = await loadOpeningBook();
    report();
    const worker = async () => {
      const engine = new StockfishEngine();
      try {
        while (next < todo.length && !ctrl.signal.aborted) {
          const i = next++;
          const { game, side } = todo[i];
          const analyses = await analyseGame(engine, game, {
            depth: DEPTHS.fast,
            signal: ctrl.signal,
            onProgress: (done, total) => {
              live.set(i, done / Math.max(total, 1));
              report();
            },
          });
          live.delete(i);
          const review = buildReview(game, analyses, book);
          const title = `${game.headers.White ?? "White"} vs ${game.headers.Black ?? "Black"}`;
          saveMistakes(mistakesFrom(review, title, [side]));
          recordInsight(insightFrom(review, side, `${gameKey(game)}|${side}`, title, gamePlayedAt(game)));
          statsStore.set((s) => ({ ...s, reviews: s.reviews + 1 }));
          added++;
          report();
        }
      } catch (e) {
        stopAll();
        throw e;
      } finally {
        engine.stop();
      }
    };
    await Promise.all(Array.from({ length: engines }, worker));
    if (signal?.aborted) throw new AnalysisCancelled();
    return added;
  } finally {
    signal?.removeEventListener("abort", stopAll);
  }
}
