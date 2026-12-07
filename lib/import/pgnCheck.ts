import { parsePgn } from "@/lib/game/parse";
import { readHeaders, splitPgn } from "./pgnFile";

/** What the confirmation card shows about a game before it's analysed. */
export interface GameFacts {
  white: string;
  black: string;
  whiteElo?: string;
  blackElo?: string;
  result: string;
  date?: string;
  event?: string;
  /** Full moves (a move = White's and Black's turn). */
  moves: number;
  timeControl?: string;
}

/** "600+5" → "10 min + 5 s", "180" → "3 min", "1/259200" → "Daily". */
export function timeControlLabel(tc: string | undefined): string | undefined {
  if (!tc || tc === "-" || tc === "?") return undefined;
  if (tc.includes("/")) return "Daily";
  const [base, inc] = tc.split("+").map(Number);
  if (!Number.isFinite(base)) return undefined;
  const main = base >= 60 ? `${+(base / 60).toFixed(1)} min` : `${base} s`;
  return inc ? `${main} + ${inc} s` : main;
}

const blank = (v: string | undefined) => !v || /^[?.\s]*$/.test(v);

/** Reads one game for the confirmation card. Throws a friendly Error if the moves don't make sense. */
export function describeGame(pgn: string): GameFacts {
  const game = parsePgn(pgn);
  const h = readHeaders(pgn);
  const date = (h.UTCDate ?? h.Date ?? "").replace(/\.\?\?/g, "");
  return {
    white: blank(h.White) ? "White" : h.White,
    black: blank(h.Black) ? "Black" : h.Black,
    whiteElo: blank(h.WhiteElo) ? undefined : h.WhiteElo,
    blackElo: blank(h.BlackElo) ? undefined : h.BlackElo,
    result:
      h.Result && h.Result !== "*"
        ? h.Result.replace("1/2-1/2", "½–½")
        : game.ending === "checkmate"
          ? game.moves.length % 2
            ? "1-0"
            : "0-1"
          : "Unfinished",
    date: blank(date) ? undefined : date,
    event: blank(h.Event) ? undefined : h.Event,
    moves: Math.ceil(game.moves.length / 2),
    timeControl: timeControlLabel(h.TimeControl),
  };
}

export type PgnCheck = { ok: true; games: string[] } | { ok: false; error: string };

/** Splits pasted or uploaded text into games, with a plain-English error when there are none. */
export function checkPgn(text: string, source: "paste" | "file" = "paste"): PgnCheck {
  if (!text.trim()) return { ok: false, error: source === "file" ? "That file is empty." : "Paste a game first." };
  const games = splitPgn(text);
  if (games.length === 0)
    return {
      ok: false,
      error:
        source === "file"
          ? "That file has no chess games in it."
          : "That doesn't look like a chess game. A PGN has moves like 1. e4 e5 2. Nf3. Check that the whole game was copied.",
    };
  return { ok: true, games };
}

/** localStorage key for a pasted game you haven't reviewed yet, kept if you leave the page. */
export const DRAFT_KEY = "kibitz-pgn-draft";
