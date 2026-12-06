import { Chess } from "chess.js";
import { getOk } from "@/lib/import/types";
import type { SavedMistake } from "@/lib/profile";

/** A puzzle ready to play: show `fenBefore`, play `setup`, then the user plays solution[0], [2]… */
export interface Puzzle {
  id: string;
  rating: number | null;
  themes: string[];
  fenBefore: string;
  /** The opponent's move that sets the puzzle up (UCI), if any. */
  setup: string | null;
  /** Alternating user / opponent moves (UCI), starting with the user's. */
  solution: string[];
  source: "lichess" | "mistake";
  url?: string;
  /** For your own mistakes: what you played in the game. */
  note?: string;
}

/** Lichess puzzle "angles" we offer, with friendly names. */
export const THEMES: { id: string; name: string; blurb: string }[] = [
  { id: "mateIn1", name: "Mate in 1", blurb: "Spot the finishing blow." },
  { id: "mateIn2", name: "Mate in 2", blurb: "Two moves to checkmate." },
  { id: "fork", name: "Forks", blurb: "Attack two things at once." },
  { id: "pin", name: "Pins", blurb: "Freeze a piece in place." },
  { id: "skewer", name: "Skewers", blurb: "Hit the big piece, take the one behind." },
  { id: "discoveredAttack", name: "Discovered attacks", blurb: "Move one piece, unleash another." },
  { id: "hangingPiece", name: "Hanging pieces", blurb: "Free material, if you see it." },
  { id: "backRankMate", name: "Back-rank mates", blurb: "When the king has no air." },
  { id: "sacrifice", name: "Sacrifices", blurb: "Give something to get more." },
  { id: "deflection", name: "Deflection", blurb: "Lure a defender away." },
  { id: "attraction", name: "Attraction", blurb: "Drag the king into danger." },
  { id: "trappedPiece", name: "Trapped pieces", blurb: "Nowhere left to run." },
  { id: "promotion", name: "Promotion", blurb: "Pawns that become queens." },
  { id: "endgame", name: "Endgames", blurb: "Few pieces, precise moves." },
  { id: "opening", name: "Openings", blurb: "Tactics from the first moves." },
  { id: "mix", name: "Healthy mix", blurb: "A bit of everything." },
];

export const themeName = (id: string) => THEMES.find((t) => t.id === id)?.name ?? id;

interface LichessPuzzle {
  game: { id: string; pgn: string };
  puzzle: { id: string; rating: number; solution: string[]; themes: string[] };
}

/** The game's moves lead to the puzzle; the last one is the opponent's setup move. */
export function fromLichess(raw: LichessPuzzle): Puzzle {
  const sans = raw.game.pgn.split(/\s+/).filter(Boolean);
  const chess = new Chess();
  for (const san of sans.slice(0, -1)) chess.move(san);
  const fenBefore = chess.fen();
  const last = chess.move(sans[sans.length - 1]);
  return {
    id: raw.puzzle.id,
    rating: raw.puzzle.rating,
    themes: raw.puzzle.themes,
    fenBefore,
    setup: last.from + last.to + (last.promotion ?? ""),
    solution: raw.puzzle.solution,
    source: "lichess",
    url: `https://lichess.org/training/${raw.puzzle.id}`,
  };
}

export function fromMistake(m: SavedMistake): Puzzle {
  return {
    id: m.id,
    rating: null,
    themes: [m.label],
    fenBefore: m.fen,
    setup: null,
    solution: [m.best],
    source: "mistake",
    note: `${m.game}: you played ${m.played}.`,
  };
}

const LICHESS = "https://lichess.org/api/puzzle";

export async function fetchDaily(signal?: AbortSignal): Promise<Puzzle> {
  const res = await getOk(`${LICHESS}/daily`, "Lichess", "No daily puzzle today.", { signal });
  return fromLichess(await res.json());
}

/** A batch of puzzles on one theme ("mix" for anything). */
export async function fetchBatch(angle: string, nb = 15, signal?: AbortSignal): Promise<Puzzle[]> {
  const res = await getOk(`${LICHESS}/batch/${encodeURIComponent(angle)}?nb=${nb}`, "Lichess", "That puzzle theme doesn't exist.", {
    signal,
  });
  const data = (await res.json()) as { puzzles: LichessPuzzle[] };
  return data.puzzles.map(fromLichess);
}

/** Is this user move right? The listed move, or any checkmate on the final move. */
export function isCorrect(puzzle: Puzzle, step: number, fenBeforeMove: string, uci: string): boolean {
  if (uci === puzzle.solution[step]) return true;
  if (step !== puzzle.solution.length - 1) return false;
  const c = new Chess(fenBeforeMove);
  try {
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return false;
  }
  return c.isCheckmate();
}
