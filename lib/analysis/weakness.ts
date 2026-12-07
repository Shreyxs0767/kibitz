import type { GameRecord } from "@/lib/game/parse";
import { Chess } from "chess.js";
import { PIECE_VALUE } from "./material";
import type { Review, ReviewMove } from "./review";
import type { Color, Label, Phase } from "./types";

/** The kinds of mistake the weakness dashboard counts. */
export const WEAKNESSES = {
  hanging: { name: "Hanging pieces", theme: "hangingPiece", tip: "Before every move, check what your opponent can capture next." },
  missedFork: { name: "Missed forks", theme: "fork", tip: "Look for one move that attacks two things, especially with knights and queens." },
  allowedFork: { name: "Walking into forks", theme: "fork", tip: "Keep your king and queen off squares a knight can hit at the same time." },
  allowedMate: { name: "Missed mate threats", theme: "mate", tip: "Ask what checks your opponent has before you move." },
  missedMate: { name: "Missed checkmates", theme: "mate", tip: "Checks first: every check in a sharp position deserves a look." },
  missedWin: { name: "Missed wins", theme: "advantage", tip: "When your opponent slips, slow down and look for the punishment." },
  opening: { name: "Opening inaccuracies", theme: "opening", tip: "Develop, castle and fight for the centre before going for attacks." },
  middlegame: { name: "Middlegame mistakes", theme: "middlegame", tip: "Make a plan: find your worst piece and improve it." },
  endgame: { name: "Poor endgames", theme: "endgame", tip: "Activate your king and push passed pawns; endings reward patience." },
} as const;
export type WeaknessId = keyof typeof WEAKNESSES;

/** One reviewed game, boiled down for the dashboard. */
export interface GameInsight {
  id: string;
  /** When it was reviewed. */
  date: number;
  /** When the game was played, from its PGN headers, if known. */
  played?: number;
  title: string;
  side: Color;
  accuracy: number | null;
  phase: Record<Phase, number | null>;
  /** Inaccuracies, mistakes, misses and blunders. */
  errors: number;
  weak: Partial<Record<WeaknessId, number>>;
  /** Added later: missing on older records, which get re-checked to fill them in. */
  result?: "win" | "loss" | "draw" | null;
  /** Your best and worst winning chances during the game (%), final position left out. */
  peak?: number;
  low?: number;
  /** 0–100 for how well you used your clock; null when the PGN has no clocks. */
  time?: number | null;
}

/** Whether a record has everything the skill profile reads. */
export const isComplete = (g: GameInsight) => g.result !== undefined;

/**
 * 100 if you never ran short of time; less for each move made in time trouble
 * (under a tenth of your starting clock); 0 if you lost on time.
 */
export function timeScore(game: GameRecord, side: Color, result: GameInsight["result"]): number | null {
  const clocks = game.moves.filter((m) => m.color === side && m.clock !== undefined).map((m) => m.clock!);
  if (clocks.length < 5) return null;
  if (result === "loss" && /time/i.test(game.headers.Termination ?? "")) return 0;
  const low = Math.max(clocks[0], ...clocks.slice(0, 3)) * 0.1;
  return Math.round(100 * (1 - clocks.filter((c) => c < low).length / clocks.length));
}

const BAD: Label[] = ["inaccuracy", "mistake", "miss", "blunder"];

/** True if the move leaves its piece attacking two or more targets: the king, bigger pieces, or undefended ones. */
export function isFork(fen: string, uci: string): boolean {
  const chess = new Chess(fen);
  let m;
  try {
    m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return false;
  }
  const me = m.color;
  const them = me === "w" ? "b" : "w";
  const mine = PIECE_VALUE[m.promotion ?? m.piece];
  let targets = 0;
  for (const row of chess.board())
    for (const sq of row) {
      if (!sq || sq.color !== them || sq.type === "p") continue;
      if (!chess.attackers(sq.square, me).includes(m.to)) continue;
      if (sq.type === "k" || PIECE_VALUE[sq.type] > mine || chess.attackers(sq.square, them).length === 0) targets++;
    }
  return targets >= 2;
}

/** What went wrong with one bad move (a move can be several things at once). */
export function weaknessesOf(m: ReviewMove): WeaknessId[] {
  if (!BAD.includes(m.label)) return [];
  const out: WeaknessId[] = [m.phase];
  const e = m.explanation;
  if (/allows mate/.test(e)) out.push("allowedMate");
  else if (/mate in/.test(e)) out.push("missedMate");
  else if (m.label === "miss") out.push("missedWin");
  if (/loses (your|a pawn|material)/.test(e)) out.push("hanging");
  if (m.bestUci && m.bestUci !== m.uci && isFork(m.fenBefore, m.bestUci)) out.push("missedFork");
  const reply = m.replyLine?.[0];
  if (reply) {
    const after = new Chess(m.fenAfter);
    try {
      const r = after.move(reply);
      if (isFork(m.fenAfter, r.from + r.to + (r.promotion ?? ""))) out.push("allowedFork");
    } catch {}
  }
  return out;
}

/** A stable id for a game, so reviewing it twice doesn't count it twice. */
export function gameKey(game: GameRecord): string {
  return [game.headers.White, game.headers.Black, game.headers.Date, game.moves.length, game.moves.at(-1)?.uci].join("|");
}

/** When a game was played, from its PGN date and time headers (UTC). Null if the PGN doesn't say. */
export function gamePlayedAt(game: GameRecord): number | null {
  return parsePgnDate(game.headers.UTCDate ?? game.headers.Date, game.headers.UTCTime ?? game.headers.EndTime ?? game.headers.StartTime);
}

function parsePgnDate(date?: string, time?: string): number | null {
  if (!date || !/^\d{4}\.\d{2}\.\d{2}$/.test(date)) return null;
  const t = time && /^\d{2}:\d{2}:\d{2}$/.test(time) ? time : "00:00:00";
  const ms = Date.parse(`${date.replace(/\./g, "-")}T${t}Z`);
  return Number.isNaN(ms) ? null : ms;
}

/** Sort key for the dashboard: when the game was played, else the PGN date kept in its id, else when it was reviewed. */
export function insightTime(g: GameInsight): number {
  return g.played ?? parsePgnDate(g.id.split("|")[2]) ?? g.date;
}

/** The dashboard record for `side` in a finished review. */
export function insightFrom(review: Review, side: Color, id: string, title: string, game?: GameRecord): GameInsight {
  const weak: Partial<Record<WeaknessId, number>> = {};
  let errors = 0;
  for (const m of review.moves) {
    if (m.color !== side || !BAD.includes(m.label)) continue;
    errors++;
    for (const w of weaknessesOf(m)) weak[w] = (weak[w] ?? 0) + 1;
  }
  const p = review.players[side];
  const played = game ? gamePlayedAt(game) : null;
  const res = game?.headers.Result;
  const result = res === "1/2-1/2" ? "draw" : res === "1-0" || res === "0-1" ? ((res === "1-0") === (side === "w") ? "win" : "loss") : null;
  // Your winning chances through the game, leaving out the final position (a mate or a resignation says nothing new)
  const yours = review.whiteWinPercents.slice(0, -1).map((w) => (side === "w" ? w : 100 - w));
  return {
    id,
    date: Date.now(),
    ...(played ? { played } : {}),
    title,
    side,
    accuracy: p.accuracy,
    phase: p.phaseAccuracy,
    errors,
    weak,
    ...(game && {
      result,
      peak: Math.round(Math.max(50, ...yours)),
      low: Math.round(Math.min(50, ...yours)),
      time: timeScore(game, side, result),
    }),
  };
}

/** Totals over the newest `n` games: each weakness, most frequent first, and average accuracy per phase. */
export function summarizeInsights(all: GameInsight[], n: number) {
  const games = all.slice(0, n);
  const totals = new Map<WeaknessId, number>();
  for (const g of games) for (const [k, v] of Object.entries(g.weak)) totals.set(k as WeaknessId, (totals.get(k as WeaknessId) ?? 0) + (v ?? 0));
  const avg = (xs: (number | null)[]) => {
    const ok = xs.filter((x): x is number => x !== null);
    return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
  };
  return {
    games: games.length,
    weaknesses: [...totals].sort((a, b) => b[1] - a[1]).map(([id, count]) => ({ id, count, perGame: count / Math.max(1, games.length) })),
    accuracy: avg(games.map((g) => g.accuracy)),
    phase: {
      opening: avg(games.map((g) => g.phase.opening)),
      middlegame: avg(games.map((g) => g.phase.middlegame)),
      endgame: avg(games.map((g) => g.phase.endgame)),
    } as Record<Phase, number | null>,
    /** Oldest first, for the trend line. */
    trend: games.map((g) => g.accuracy).reverse(),
  };
}
