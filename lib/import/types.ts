import type { Color } from "@/lib/analysis/types";

export type GameSource = "chesscom" | "lichess" | "pgn" | "kibitz";
export type GameResult = "1-0" | "0-1" | "1/2-1/2" | "*";

/** One game in a list the user picks from. */
export interface GameSummary {
  id: string;
  source: GameSource;
  white: { name: string; rating?: number };
  black: { name: string; rating?: number };
  result: GameResult;
  /** bullet / blitz / rapid / classical / daily */
  speed?: string;
  /** When the game ended, ms since epoch. */
  playedAt?: number;
  opening?: string;
  url?: string;
  pgn: string;
}

/** A failure we can explain to the user in plain words. */
export class ImportError extends Error {
  name = "ImportError";
}

/** Which colour `username` played in this game, if either. */
export function colorOf(game: GameSummary, username: string | undefined): Color | null {
  if (!username) return null;
  const u = username.toLowerCase();
  if (game.white.name.toLowerCase() === u) return "w";
  if (game.black.name.toLowerCase() === u) return "b";
  return null;
}

export function outcomeFor(result: GameResult, color: Color): "win" | "loss" | "draw" | null {
  if (result === "1/2-1/2") return "draw";
  if (result === "*") return null;
  return (result === "1-0") === (color === "w") ? "win" : "loss";
}

/** Fetch wrapper that turns network failures and bad statuses into ImportErrors. */
export async function getOk(
  url: string,
  site: string,
  notFound: string,
  init: RequestInit = {},
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  let res: Response;
  try {
    res = await fetchFn(url, init);
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ImportError(`Couldn't reach ${site}. Check your connection and try again.`);
  }
  if (res.status === 404 || res.status === 410) throw new ImportError(notFound);
  if (res.status === 429) throw new ImportError(`${site} says we're asking too fast. Wait a minute and try again.`);
  if (!res.ok) throw new ImportError(`${site} had a problem (error ${res.status}). Try again in a moment.`);
  return res;
}
