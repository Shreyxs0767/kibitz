import type { PositionAnalysis } from "@/lib/analysis/types";
import type { GameRecord } from "@/lib/game/parse";
import { parseInfo, sideToMove, type InfoLine } from "./uci";

const ENGINE_URL = "/engine/stockfish-19-lite-single.js";

export const DEPTHS = { fast: 12, standard: 16, deep: 20 } as const;
export type DepthName = keyof typeof DEPTHS;

export class AnalysisCancelled extends Error {
  constructor() {
    super("Analysis cancelled");
  }
}

/**
 * Runs Stockfish in a Web Worker (a background thread), so the page stays
 * responsive. One position at a time.
 */
export class StockfishEngine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private listener: ((line: string) => void) | null = null;
  private rejectPending: ((e: Error) => void) | null = null;
  private busy = false;

  constructor(private multiPv = 2) {}

  /** Changes the number of lines; takes effect from the next analysis. */
  setLines(n: number) {
    if (n === this.multiPv) return;
    this.multiPv = n;
    this.stop(); // restart with the new setting
  }

  /** Stops the current search, if there is one. */
  cancel() {
    if (this.busy) this.stop();
  }

  private send(cmd: string) {
    this.worker!.postMessage(cmd);
  }

  /** Waits for the engine to print a line matching `test`. */
  private waitFor(test: (line: string) => boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      this.rejectPending = reject;
      this.listener = (line) => {
        if (test(line)) {
          this.listener = null;
          this.rejectPending = null;
          resolve();
        }
      };
    });
  }

  private start(): Promise<void> {
    if (this.ready) return this.ready;
    this.worker = new Worker(ENGINE_URL);
    this.worker.onmessage = (e: MessageEvent) => this.listener?.(String(e.data));
    this.worker.onerror = () =>
      this.rejectPending?.(new Error("The chess engine couldn't start in this browser."));
    this.ready = (async () => {
      const uciOk = this.waitFor((l) => l === "uciok");
      this.send("uci");
      await uciOk;
      this.send(`setoption name MultiPV value ${this.multiPv}`);
      this.send("setoption name Hash value 32");
      await this.isReady();
    })();
    return this.ready;
  }

  private async isReady() {
    const ok = this.waitFor((l) => l === "readyok");
    this.send("isready");
    await ok;
  }

  async newGame() {
    await this.start();
    this.send("ucinewgame");
    await this.isReady();
  }

  async analyse(fen: string, depth: number): Promise<PositionAnalysis> {
    this.busy = true;
    try {
      return await this.search(fen, depth);
    } finally {
      this.busy = false;
    }
  }

  private async search(fen: string, depth: number): Promise<PositionAnalysis> {
    await this.start();
    const lines = new Map<number, InfoLine>();
    const side = sideToMove(fen);
    const done = new Promise<void>((resolve, reject) => {
      this.rejectPending = reject;
      this.listener = (line) => {
        if (line.startsWith("info ")) {
          const info = parseInfo(line, side);
          if (info) lines.set(info.multipv, info);
        } else if (line.startsWith("bestmove")) {
          this.listener = null;
          this.rejectPending = null;
          resolve();
        }
      };
    });
    this.send(`position fen ${fen}`);
    this.send(`go depth ${depth}`);
    await done;
    return {
      fen,
      lines: [...lines.entries()]
        .sort(([a], [b]) => a - b)
        .map(([, { score, pv, depth }]) => ({ score, pv, depth })),
    };
  }

  /** Stops everything immediately. The engine restarts on the next request. */
  stop() {
    this.busy = false;
    this.rejectPending?.(new AnalysisCancelled());
    this.rejectPending = null;
    this.listener = null;
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }
}

export interface AnalyseGameOptions {
  depth: number;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

/**
 * Analyses every position of a game. Result[i] is the position before move i;
 * the last entry is the final position (null if the game ended on the board).
 */
export async function analyseGame(
  engine: StockfishEngine,
  game: GameRecord,
  { depth, onProgress, signal }: AnalyseGameOptions,
): Promise<(PositionAnalysis | null)[]> {
  const fens = game.moves.map((m) => m.fenBefore);
  const finalFen = game.moves[game.moves.length - 1].fenAfter;
  const total = fens.length + (game.ending ? 0 : 1);
  const onAbort = () => engine.stop();
  signal?.addEventListener("abort", onAbort);
  try {
    if (signal?.aborted) throw new AnalysisCancelled();
    await engine.newGame();
    const results: (PositionAnalysis | null)[] = [];
    for (const fen of fens) {
      onProgress?.(results.length, total);
      results.push(await engine.analyse(fen, depth));
    }
    if (game.ending) results.push(null);
    else {
      onProgress?.(results.length, total);
      results.push(await engine.analyse(finalFen, depth));
    }
    onProgress?.(total, total);
    return results;
  } finally {
    signal?.removeEventListener("abort", onAbort);
  }
}
