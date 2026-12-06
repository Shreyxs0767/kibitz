import { Chess } from "chess.js";
import { getOk } from "@/lib/import/types";
import { mistakesStore, statsStore, trainingStore, type SavedMistake } from "@/lib/profile";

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

export type ThemeGroup = "Tactics" | "Checkmates" | "Strategy" | "Pawns and special moves" | "Endgames" | "Phase and length";
export const THEME_GROUPS: ThemeGroup[] = ["Tactics", "Checkmates", "Strategy", "Pawns and special moves", "Endgames", "Phase and length"];

const t = (group: ThemeGroup, id: string, name: string, blurb: string) => ({ group, id, name, blurb });

/** Lichess puzzle "angles" we offer, with friendly names. Every id is checked against the Lichess API. */
export const THEMES: { group: ThemeGroup | null; id: string; name: string; blurb: string }[] = [
  t("Tactics", "fork", "Forks", "Attack two things at once."),
  t("Tactics", "pin", "Pins", "Freeze a piece in place."),
  t("Tactics", "skewer", "Skewers", "Hit the big piece, take the one behind."),
  t("Tactics", "discoveredAttack", "Discovered attacks", "Move one piece and the one behind it attacks."),
  t("Tactics", "discoveredCheck", "Discovered check", "Move one piece and the one behind it gives check."),
  t("Tactics", "doubleCheck", "Double check", "Two checks at once: the king must run."),
  t("Tactics", "hangingPiece", "Hanging pieces", "Free material, if you see it."),
  t("Tactics", "sacrifice", "Sacrifices", "Give something to get more."),
  t("Tactics", "deflection", "Deflection", "Lure a defender away."),
  t("Tactics", "attraction", "Attraction", "Drag the king into danger."),
  t("Tactics", "capturingDefender", "Remove the defender", "Take the piece that guards."),
  t("Tactics", "trappedPiece", "Trapped pieces", "Nowhere left to run."),
  t("Tactics", "clearance", "Clearance", "Get out of the way, with tempo."),
  t("Tactics", "interference", "Interference", "Cut the line between defenders."),
  t("Tactics", "intermezzo", "In-between moves", "A surprise move before the obvious one."),
  t("Tactics", "xRayAttack", "X-ray attacks", "Attack through another piece."),
  t("Tactics", "exposedKing", "Exposed king", "Punish a king without cover."),
  t("Tactics", "attackingF2F7", "Attack f2 / f7", "The weakest squares at the start."),
  t("Tactics", "kingsideAttack", "Kingside attack", "Storm the castled king."),
  t("Tactics", "queensideAttack", "Queenside attack", "Strike on the other wing."),
  t("Checkmates", "mate", "Any checkmate", "Finish the game, any way you can."),
  t("Checkmates", "mateIn1", "Mate in 1", "Spot the finishing blow."),
  t("Checkmates", "mateIn2", "Mate in 2", "Two moves to checkmate."),
  t("Checkmates", "mateIn3", "Mate in 3", "Calculate three moves deep."),
  t("Checkmates", "mateIn4", "Mate in 4", "Long forcing lines."),
  t("Checkmates", "mateIn5", "Mate in 5+", "For deep calculators."),
  t("Checkmates", "backRankMate", "Back-rank mates", "When the king has no air."),
  t("Checkmates", "smotheredMate", "Smothered mate", "A knight mates a boxed-in king."),
  t("Checkmates", "anastasiaMate", "Anastasia's mate", "Knight and rook on the edge."),
  t("Checkmates", "arabianMate", "Arabian mate", "Rook and knight in the corner."),
  t("Checkmates", "bodenMate", "Boden's mate", "Two crossing bishops."),
  t("Checkmates", "doubleBishopMate", "Double bishop mate", "Two bishops side by side."),
  t("Checkmates", "dovetailMate", "Dovetail mate", "The queen mates face to face."),
  t("Checkmates", "hookMate", "Hook mate", "Rook, knight and pawn together."),
  t("Checkmates", "killBoxMate", "Kill box mate", "Rook and queen make a box."),
  t("Checkmates", "vukovicMate", "Vukovic mate", "Rook and knight cut the king off."),
  t("Checkmates", "triangleMate", "Triangle mate", "Queen and rook in a triangle."),
  t("Checkmates", "blindSwineMate", "Blind swine mate", "Two rooks on the 7th rank."),
  t("Checkmates", "balestraMate", "Balestra mate", "Bishop and queen from afar."),
  t("Checkmates", "cornerMate", "Corner mate", "Trap the king in the corner."),
  t("Checkmates", "epauletteMate", "Epaulette mate", "Blocked in by its own pieces."),
  t("Checkmates", "morphysMate", "Morphy's mate", "Bishop and rook, the classic way."),
  t("Checkmates", "operaMate", "Opera mate", "Rook and bishop on the back rank."),
  t("Checkmates", "pillsburysMate", "Pillsbury's mate", "Rook and bishop on open lines."),
  t("Checkmates", "swallowstailMate", "Swallow's tail mate", "The queen mates in a V shape."),
  t("Strategy", "quietMove", "Quiet moves", "No check, no capture, still winning."),
  t("Strategy", "defensiveMove", "Defence", "Find the move that saves you."),
  t("Strategy", "zugzwang", "Zugzwang", "Any move they make loses."),
  t("Strategy", "advantage", "Win an advantage", "Not a knockout, but a clear edge."),
  t("Strategy", "crushing", "Crushing blows", "Win decisive material."),
  t("Strategy", "equality", "Save the game", "Fight back to equal."),
  t("Pawns and special moves", "promotion", "Promotion", "Pawns that become queens."),
  t("Pawns and special moves", "underPromotion", "Underpromotion", "Sometimes a knight is better."),
  t("Pawns and special moves", "advancedPawn", "Advanced pawns", "A pawn near the end is a monster."),
  t("Pawns and special moves", "enPassant", "En passant", "The special pawn capture."),
  t("Pawns and special moves", "castling", "Castling", "When castling is the tactic."),
  t("Endgames", "endgame", "All endgames", "Few pieces, precise moves."),
  t("Endgames", "pawnEndgame", "Pawn endgames", "Kings and pawns only."),
  t("Endgames", "rookEndgame", "Rook endgames", "The most common endgame."),
  t("Endgames", "bishopEndgame", "Bishop endgames", "Long diagonals, colour complexes."),
  t("Endgames", "knightEndgame", "Knight endgames", "Hops, forks and outposts."),
  t("Endgames", "queenEndgame", "Queen endgames", "Checks everywhere."),
  t("Endgames", "queenRookEndgame", "Queen and rook", "Heavy pieces only."),
  t("Phase and length", "opening", "Openings", "Tactics from the first moves."),
  t("Phase and length", "middlegame", "Middlegame", "Where most games are decided."),
  t("Phase and length", "oneMove", "One-movers", "Quick, single-move wins."),
  t("Phase and length", "short", "Short", "Two-move puzzles."),
  t("Phase and length", "long", "Long", "Three moves to the win."),
  t("Phase and length", "veryLong", "Very long", "Four moves or more."),
  t("Phase and length", "master", "From master games", "Positions masters reached."),
  t("Phase and length", "masterVsMaster", "Master vs master", "Both players were masters."),
  t("Phase and length", "superGM", "From super GM games", "The very top players."),
  { group: null, id: "mix", name: "Healthy mix", blurb: "A bit of everything." },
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

/**
 * Lichess picks difficulty relative to a 1500 rating when nobody is signed in, so we ask for the
 * level nearest our own rating. Measured averages: easiest ~870, easier ~1215, normal ~1500,
 * harder ~1650, hardest ~1990. shortcut: nothing above ~2100 exists anonymously; a Lichess login would be needed.
 */
export function difficultyFor(rating: number): string {
  if (rating < 1040) return "easiest";
  if (rating < 1360) return "easier";
  if (rating < 1575) return "normal";
  if (rating < 1820) return "harder";
  return "hardest";
}

/** A batch of puzzles on one theme ("mix" for anything), pitched at your puzzle rating. */
export async function fetchBatch(angle: string, nb = 15, signal?: AbortSignal): Promise<Puzzle[]> {
  const difficulty = difficultyFor(statsStore.get().puzzleRating);
  const url = `${LICHESS}/batch/${encodeURIComponent(angle)}?nb=${nb}&difficulty=${difficulty}`;
  const res = await getOk(url, "Lichess", "That puzzle theme doesn't exist.", {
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

/* ------------------------------------------------- Smart Shuffle and Smart Dash */

// Too broad to call a weak spot
const GENERIC = new Set(["mate", "crushing", "advantage", "equality", "endgame"]);
const isSkill = (id: string) => !GENERIC.has(id) && THEMES.some((t) => t.id === id && t.group && t.group !== "Phase and length");

/** Count a finished puzzle against each skill theme it has. */
export function recordThemes(themes: string[], solved: boolean) {
  trainingStore.set((t) => {
    const next = { ...t.themes };
    for (const id of themes.filter(isSkill)) {
      const s = next[id] ?? { tried: 0, missed: 0 };
      next[id] = { tried: s.tried + 1, missed: s.missed + (solved ? 0 : 1) };
    }
    return { ...t, themes: next };
  });
}

/** Themes you miss most often (needs 2+ tries and at least one miss). */
export function weakestThemes(themes: Record<string, { tried: number; missed: number }>, n = 3): string[] {
  return Object.entries(themes)
    .filter(([id, s]) => isSkill(id) && s.tried >= 2 && s.missed > 0)
    .sort(([, a], [, b]) => b.missed / b.tried - a.missed / a.tried || b.missed - a.missed)
    .slice(0, n)
    .map(([id]) => id);
}

/** The idea behind a puzzle, in plain words. */
export function explain(p: Puzzle): string {
  if (p.source === "mistake") return p.note ?? "";
  const t = THEMES.find((t) => p.themes.includes(t.id) && isSkill(t.id));
  return t ? `${t.name}: ${t.blurb}` : "";
}

/** The board as you see it: after the opponent's setup move. */
function afterSetup(p: Puzzle): Chess {
  const c = new Chess(p.fenBefore);
  if (p.setup) c.move({ from: p.setup.slice(0, 2), to: p.setup.slice(2, 4), promotion: p.setup[4] });
  return c;
}

export const puzzleFen = (p: Puzzle) => afterSetup(p).fen();

/** The theme that best names a puzzle: a skill if it has one. */
export const mainTheme = (p: Puzzle) => p.themes.find(isSkill) ?? p.themes.find((id) => THEMES.some((t) => t.id === id && t.group)) ?? "mix";

/** The first move of the answer, written like Nf7+. */
export function answerSan(p: Puzzle): string {
  try {
    const uci = p.solution[0];
    return afterSetup(p).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch {
    return p.solution[0];
  }
}

/**
 * A training set built from you: unsolved mistakes from your reviews, mixed in
 * with puzzles on the themes you miss most. Falls back to a healthy mix.
 */
export async function fetchSmart(signal?: AbortSignal, skip: Set<string> = new Set()): Promise<Puzzle[]> {
  const weak = weakestThemes(trainingStore.get().themes);
  const batches = await Promise.all((weak.length ? weak : ["mix"]).map((id) => fetchBatch(id, weak.length ? 6 : 15, signal)));
  const lichess = batches.flat().filter((p) => !skip.has(p.id)).sort(() => Math.random() - 0.5);
  const mine = mistakesStore.get().filter((m) => !m.solved && !skip.has(m.id)).sort(() => Math.random() - 0.5).slice(0, 5).map(fromMistake);
  // One of your own positions every third puzzle
  const out: Puzzle[] = [];
  while (lichess.length || mine.length) {
    if (mine.length && out.length % 3 === 1) out.push(mine.shift()!);
    else out.push(lichess.shift() ?? mine.shift()!);
  }
  return out;
}
