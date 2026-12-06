import { getOk } from "@/lib/import/types";

/** One candidate move in the masters database. */
export interface ExplorerMove {
  uci: string;
  san: string;
  averageRating: number;
  white: number;
  draws: number;
  black: number;
  opening: { eco: string; name: string } | null;
}

export interface ExplorerGame {
  id: string;
  uci: string;
  winner: "white" | "black" | null;
  white: { name: string; rating: number };
  black: { name: string; rating: number };
  year: number;
}

export interface ExplorerResult {
  white: number;
  draws: number;
  black: number;
  moves: ExplorerMove[];
  topGames: ExplorerGame[];
  opening: { eco: string; name: string } | null;
}

const API = "https://explorer.lichess.ovh";
const cache = new Map<string, ExplorerResult>();

/** Masters games (over-the-board, 2200+) reaching the position after `ucis` from the start. */
export async function fetchMasters(ucis: string[], signal?: AbortSignal): Promise<ExplorerResult> {
  const key = ucis.join(",");
  const hit = cache.get(key);
  if (hit) return hit;
  const res = await getOk(`${API}/masters?play=${key}&moves=12&topGames=6`, "The Lichess explorer", "Position not found.", { signal });
  const data = (await res.json()) as ExplorerResult;
  cache.set(key, data);
  return data;
}

export async function fetchMasterPgn(id: string): Promise<string> {
  const res = await getOk(`${API}/masters/pgn/${encodeURIComponent(id)}`, "The Lichess explorer", "That game isn't available.");
  return res.text();
}

export const total = (r: { white: number; draws: number; black: number }) => r.white + r.draws + r.black;

/** Popular openings to jump straight into. */
export const START_LINES: { name: string; ucis: string[] }[] = [
  { name: "Italian Game", ucis: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"] },
  { name: "Ruy Lopez", ucis: ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5"] },
  { name: "Sicilian Defense", ucis: ["e2e4", "c7c5"] },
  { name: "French Defense", ucis: ["e2e4", "e7e6"] },
  { name: "Caro-Kann", ucis: ["e2e4", "c7c6"] },
  { name: "Queen's Gambit", ucis: ["d2d4", "d7d5", "c2c4"] },
  { name: "King's Indian", ucis: ["d2d4", "g8f6", "c2c4", "g7g6"] },
  { name: "London System", ucis: ["d2d4", "d7d5", "c1f4"] },
  { name: "English", ucis: ["c2c4"] },
];
