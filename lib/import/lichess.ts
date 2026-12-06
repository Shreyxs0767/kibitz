import { readHeaders } from "./pgnFile";
import type { GamePager } from "./chesscom";
import { getOk, ImportError, type GameResult, type GameSummary } from "./types";

const SITE = "Lichess";

export type LichessInput = { kind: "game"; id: string } | { kind: "user"; name: string };

/**
 * Understands a Lichess game link (lichess.org/AbCdEfGh, …/black, …#32,
 * the 12-character player link) or a profile link / plain username.
 */
export function parseLichessInput(input: string): LichessInput | null {
  const text = input.trim();
  if (!text) return null;
  const url = /^(?:https?:\/\/)?(?:www\.|[a-z]{2}\.)?lichess\.org\/(.*)$/i.exec(text);
  if (url) {
    const path = url[1].split(/[?#]/)[0].split("/").filter(Boolean);
    if (path[0] === "@" && path[1]) return { kind: "user", name: path[1] };
    const id = path[0] === "game" && path[1] === "export" ? path[2] : path[0];
    if (id && /^[A-Za-z0-9]{8}([A-Za-z0-9]{4})?$/.test(id)) return { kind: "game", id: id.slice(0, 8) };
    return null;
  }
  if (/^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/.test(text)) return { kind: "user", name: text };
  return null;
}

/** Summary for a single exported Lichess game. */
export function summariseLichessPgn(id: string, pgn: string): GameSummary {
  const h = readHeaders(pgn);
  const result = (["1-0", "0-1", "1/2-1/2"] as const).find((r) => r === h.Result) ?? "*";
  return {
    id,
    source: "lichess",
    white: { name: h.White ?? "White", rating: Number(h.WhiteElo) || undefined },
    black: { name: h.Black ?? "Black", rating: Number(h.BlackElo) || undefined },
    result,
    opening: h.Opening,
    url: `https://lichess.org/${id}`,
    pgn,
  };
}

export async function fetchLichessGame(id: string, { signal, fetchFn = fetch }: { signal?: AbortSignal; fetchFn?: typeof fetch } = {}) {
  const res = await getOk(
    `https://lichess.org/game/export/${id}?clocks=true&evals=false&literate=false`,
    SITE,
    "Couldn't find that Lichess game. Check the link.",
    { signal, headers: { Accept: "application/x-chess-pgn" } },
    fetchFn,
  );
  const pgn = await res.text();
  if (!/\n\s*1\.\s/.test(pgn)) throw new ImportError("That Lichess game has no moves to review.");
  return summariseLichessPgn(id, pgn);
}

interface LichessApiPlayer {
  user?: { name: string };
  aiLevel?: number;
  rating?: number;
}
export interface LichessApiGame {
  id: string;
  variant: string;
  speed?: string;
  status: string;
  lastMoveAt?: number;
  createdAt?: number;
  winner?: "white" | "black";
  opening?: { name: string };
  players: { white: LichessApiPlayer; black: LichessApiPlayer };
  pgn?: string;
}

const playerName = (p: LichessApiPlayer, fallback: string) =>
  p.user?.name ?? (p.aiLevel ? `Stockfish level ${p.aiLevel}` : fallback);

/** Converts one game from the Lichess API. Variants and unplayed games are skipped. */
export function fromLichess(g: LichessApiGame): GameSummary | null {
  if (g.variant !== "standard" || !g.pgn || ["created", "started", "aborted", "noStart"].includes(g.status)) return null;
  if (!/\n\s*1\.\s/.test(g.pgn)) return null;
  const result: GameResult = g.winner === "white" ? "1-0" : g.winner === "black" ? "0-1" : "1/2-1/2";
  return {
    id: g.id,
    source: "lichess",
    white: { name: playerName(g.players.white, "White"), rating: g.players.white.rating },
    black: { name: playerName(g.players.black, "Black"), rating: g.players.black.rating },
    result,
    speed: g.speed === "correspondence" ? "daily" : g.speed,
    playedAt: g.lastMoveAt ?? g.createdAt,
    opening: g.opening?.name,
    url: `https://lichess.org/${g.id}`,
    pgn: g.pgn,
  };
}

/** Pages back through a player's whole Lichess history, games against Stockfish included. */
export function lichessPager(username: string, { fetchFn = fetch }: { fetchFn?: typeof fetch } = {}): GamePager {
  const name = username.trim();
  let until: number | undefined;
  let finished = false;
  return {
    done: () => finished,
    async next(want, signal) {
      const params = new URLSearchParams({
        max: String(want),
        finished: "true",
        pgnInJson: "true",
        clocks: "true",
        opening: "true",
        evals: "false",
      });
      if (until) params.set("until", String(until));
      const res = await getOk(
        `https://lichess.org/api/games/user/${encodeURIComponent(name)}?${params}`,
        SITE,
        `No Lichess player called "${name}". Check the spelling.`,
        { signal, headers: { Accept: "application/x-ndjson" } },
        fetchFn,
      );
      const raw = (await res.text())
        .split("\n")
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l) as LichessApiGame);
      // Newest first, so the next page starts just before the oldest game here
      const oldest = raw.at(-1)?.createdAt;
      if (raw.length < want || !oldest) finished = true;
      else until = oldest - 1;
      return raw.map(fromLichess).filter((g): g is GameSummary => g !== null);
    },
  };
}

/** A player's most recent finished games, newest first. */
export async function fetchLichessGames(
  username: string,
  { signal, want = 30, fetchFn = fetch }: { signal?: AbortSignal; want?: number; fetchFn?: typeof fetch } = {},
): Promise<GameSummary[]> {
  const games = await lichessPager(username, { fetchFn }).next(want, signal);
  if (games.length === 0) throw new ImportError(`${username.trim()} has no finished standard games on Lichess yet.`);
  return games;
}
