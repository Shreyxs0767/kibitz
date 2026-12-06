import type { GameResult, GameSummary } from "./types";

const HEADER = /^\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/;

/** Reads the [Tag "value"] pairs at the top of a PGN, without parsing moves. */
export function readHeaders(pgn: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of pgn.split("\n")) {
    const m = HEADER.exec(line.trim());
    if (m) out[m[1]] = m[2].replace(/\\(.)/g, "$1");
  }
  return out;
}

/** Splits a file that may hold many games into one PGN string per game. */
export function splitPgn(text: string): string[] {
  const lines = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
  const games: string[] = [];
  let current: string[] = [];
  let seenMoves = false;
  for (const line of lines) {
    const t = line.trim();
    // A header after movetext means the next game has started
    if (t.startsWith("[") && seenMoves) {
      games.push(current.join("\n"));
      current = [];
      seenMoves = false;
    }
    if (t && !t.startsWith("[")) seenMoves = true;
    current.push(line);
  }
  if (current.some((l) => l.trim())) games.push(current.join("\n"));
  return games.map((g) => g.trim()).filter((g) => /\d+\s*\./.test(g) || /[a-h][1-8]/.test(g.replace(/\[.*\]/g, "")));
}

const RESULTS: GameResult[] = ["1-0", "0-1", "1/2-1/2", "*"];

function toNumber(v: string | undefined) {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Summary for a game that came from a pasted or uploaded PGN. */
export function summariseFromPgn(pgn: string, index: number): GameSummary {
  const h = readHeaders(pgn);
  const date = (h.UTCDate ?? h.Date ?? "").replace(/\?/g, "");
  const parsed = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(date);
  return {
    id: `pgn-${index}`,
    source: "pgn",
    white: { name: h.White && h.White !== "?" ? h.White : "White", rating: toNumber(h.WhiteElo) },
    black: { name: h.Black && h.Black !== "?" ? h.Black : "Black", rating: toNumber(h.BlackElo) },
    result: RESULTS.includes(h.Result as GameResult) ? (h.Result as GameResult) : "*",
    playedAt: parsed ? Date.UTC(+parsed[1], +parsed[2] - 1, +parsed[3]) : undefined,
    opening: h.Opening,
    pgn,
  };
}
