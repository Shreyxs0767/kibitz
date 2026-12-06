import { getOk, ImportError, type GameResult, type GameSummary } from "./types";

const API = "https://api.chess.com/pub/player";
const SITE = "Chess.com";

export function isChessComUsername(name: string) {
  return /^[A-Za-z0-9_-]{3,25}$/.test(name);
}

interface ApiPlayer {
  username: string;
  rating?: number;
  result: string;
}
export interface ChessComApiGame {
  url?: string;
  uuid?: string;
  pgn?: string;
  rules?: string;
  time_class?: string;
  end_time?: number;
  eco?: string;
  white: ApiPlayer;
  black: ApiPlayer;
}

const DRAWS = new Set(["agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"]);

function resultOf(g: ChessComApiGame): GameResult {
  if (g.white.result === "win") return "1-0";
  if (g.black.result === "win") return "0-1";
  if (DRAWS.has(g.white.result) || DRAWS.has(g.black.result)) return "1/2-1/2";
  return "*";
}

/** "https://www.chess.com/openings/Sicilian-Defense-Open-Dragon..." → "Sicilian Defense Open Dragon" */
function openingName(ecoUrl: string | undefined) {
  const slug = ecoUrl?.split("/openings/")[1];
  if (!slug) return undefined;
  return slug.split("...")[0].replace(/-\d.*$/, "").replace(/-/g, " ");
}

/** Converts one game from the Chess.com API. Variants and games without moves are skipped. */
export function fromChessCom(g: ChessComApiGame): GameSummary | null {
  if (g.rules !== "chess" || !g.pgn || !/\n\s*1\.\s/.test(g.pgn)) return null;
  return {
    id: g.uuid ?? g.url ?? String(g.end_time),
    source: "chesscom",
    white: { name: g.white.username, rating: g.white.rating },
    black: { name: g.black.username, rating: g.black.rating },
    result: resultOf(g),
    speed: g.time_class,
    playedAt: g.end_time ? g.end_time * 1000 : undefined,
    opening: openingName(g.eco),
    url: g.url,
    pgn: g.pgn,
  };
}

/**
 * A player's most recent games, newest first. Reads monthly archives backwards
 * until it has `want` games or has looked at `maxMonths` months.
 */
export async function fetchChessComGames(
  username: string,
  { signal, want = 30, maxMonths = 3, fetchFn = fetch }: { signal?: AbortSignal; want?: number; maxMonths?: number; fetchFn?: typeof fetch } = {},
): Promise<GameSummary[]> {
  const name = username.trim();
  if (!isChessComUsername(name)) throw new ImportError("Chess.com usernames are 3 to 25 letters, numbers, - or _.");
  const notFound = `No Chess.com player called "${name}". Check the spelling.`;
  const res = await getOk(`${API}/${name.toLowerCase()}/games/archives`, SITE, notFound, { signal }, fetchFn);
  const { archives = [] } = (await res.json()) as { archives?: string[] };
  if (archives.length === 0) throw new ImportError(`${name} hasn't finished any games on Chess.com yet.`);

  const games: GameSummary[] = [];
  for (const url of archives.slice(-maxMonths).reverse()) {
    const month = await getOk(url, SITE, notFound, { signal }, fetchFn);
    const { games: raw = [] } = (await month.json()) as { games?: ChessComApiGame[] };
    for (const g of raw) {
      const s = fromChessCom(g);
      if (s) games.push(s);
    }
    if (games.length >= want) break;
  }
  if (games.length === 0) throw new ImportError(`No standard chess games from ${name} in the last few months.`);
  return games.sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0)).slice(0, want);
}
