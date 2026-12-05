export type Color = "w" | "b";

/** An engine score, always from WHITE's point of view. */
export type Score =
  | { type: "cp"; value: number } // centipawns: +100 = White is a pawn up
  | { type: "mate"; value: number }; // +3 = White mates in 3, -2 = Black mates in 2

export interface EngineLine {
  score: Score;
  /** Principal variation as UCI moves, e.g. ["e2e4", "e7e5"]. */
  pv: string[];
  depth: number;
}

/** Engine output for one position. lines[0] is the best line. */
export interface PositionAnalysis {
  fen: string;
  lines: EngineLine[];
}

export const LABELS = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
  "forced",
] as const;
export type Label = (typeof LABELS)[number];

export const LABEL_NAMES: Record<Label, string> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
  excellent: "Excellent",
  good: "Good",
  book: "Book",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  miss: "Miss",
  blunder: "Blunder",
  forced: "Forced",
};

export type Phase = "opening" | "middlegame" | "endgame";
