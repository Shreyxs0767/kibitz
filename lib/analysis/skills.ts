import type { Color } from "./types";
import type { GameInsight, WeaknessId } from "./weakness";
import { colorOf, outcomeFor, type GameSummary } from "@/lib/import/types";

export type SkillId = "opening" | "middlegame" | "endgame" | "tactics" | "safety" | "consistency" | "conversion" | "resourcefulness" | "time";

export const SKILLS: Record<SkillId, { name: string; about: string; theme: string }> = {
  opening: { name: "Opening", about: "Accuracy in the first phase of the game", theme: "opening" },
  middlegame: { name: "Middlegame", about: "Accuracy once the pieces are developed", theme: "middlegame" },
  endgame: { name: "Endgame", about: "Accuracy with few pieces left", theme: "endgame" },
  tactics: { name: "Tactics", about: "Spotting forks, mates and wins your opponent allows", theme: "fork" },
  safety: { name: "Safety", about: "Not hanging pieces or walking into forks and mates", theme: "hangingPiece" },
  consistency: { name: "Consistency", about: "How steady your accuracy is from game to game", theme: "advantage" },
  conversion: { name: "Conversion", about: "Winning the games where you got a winning position", theme: "crushing" },
  resourcefulness: { name: "Resourcefulness", about: "Saving the games where you were losing", theme: "equality" },
  time: { name: "Time management", about: "Keeping enough time on your clock", theme: "dash" },
};

/** Winning chances at or above this count as "winning"; at or below 100 minus it, "losing". */
const DECISIVE = 80;

export interface Skill {
  id: SkillId;
  /** 0 to 100, or null when there's nothing to judge it on yet. */
  score: number | null;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const perGame = (games: GameInsight[], ids: WeaknessId[]) =>
  games.reduce((sum, g) => sum + ids.reduce((s, id) => s + (g.weak[id] ?? 0), 0), 0) / games.length;
// 0 slips a game scores 100; each extra slip a game costs less than the one before
const fromRate = (rate: number, k: number) => 100 / (1 + k * rate);

/** Nine 0–100 skill scores from your reviewed games. Absolute scales, not compared with other players. */
export function skillProfile(games: GameInsight[]): Skill[] {
  if (!games.length) return (Object.keys(SKILLS) as SkillId[]).map((id) => ({ id, score: null }));
  const phase = (p: "opening" | "middlegame" | "endgame") => avg(games.flatMap((g) => (g.phase[p] === null ? [] : [g.phase[p]!])));
  const accs = games.flatMap((g) => (g.accuracy === null ? [] : [g.accuracy]));
  const mean = avg(accs);
  // Standard deviation of accuracy: 0 points of spread scores 100, 25+ scores 0
  const spread = mean === null || accs.length < 3 ? null : Math.sqrt(avg(accs.map((a) => (a - mean) ** 2))!);
  const round = (x: number | null) => (x === null ? null : Math.round(Math.max(0, Math.min(100, x))));
  // Share (%) of `subset` where `good` holds; null if the subset is empty
  const share = <T,>(subset: T[], good: (x: T) => boolean) => (subset.length ? (subset.filter(good).length / subset.length) * 100 : null);
  const known = games.filter((g) => g.result !== undefined && g.result !== null);
  return [
    { id: "opening", score: round(phase("opening")) },
    { id: "tactics", score: round(fromRate(perGame(games, ["missedFork", "missedMate", "missedWin"]), 1.5)) },
    { id: "conversion", score: round(share(known.filter((g) => (g.peak ?? 0) >= DECISIVE), (g) => g.result === "win")) },
    { id: "endgame", score: round(phase("endgame")) },
    { id: "time", score: round(avg(games.flatMap((g) => (typeof g.time === "number" ? [g.time] : [])))) },
    { id: "safety", score: round(fromRate(perGame(games, ["hanging", "allowedFork", "allowedMate"]), 1)) },
    { id: "resourcefulness", score: round(share(known.filter((g) => (g.low ?? 100) <= 100 - DECISIVE), (g) => g.result !== "loss")) },
    { id: "middlegame", score: round(phase("middlegame")) },
    { id: "consistency", score: round(spread === null ? null : 100 - spread * 4) },
  ];
}

export type Grade = "strong" | "developing" | "weak";
export const gradeOf = (score: number): Grade => (score >= 75 ? "strong" : score >= 55 ? "developing" : "weak");

/** Full moves in a PGN's move text (clock comments ignored). */
export function fullMoves(pgn: string): number {
  const text = pgn.replace(/\[[^\]]*\]/g, "").replace(/\{[^}]*\}/g, "");
  let max = 0;
  for (const m of text.matchAll(/(?:^|\s)(\d+)\.(?!\d)/g)) max = Math.max(max, Number(m[1]));
  return max;
}

export type RateId = "overall" | "white" | "black" | "stronger" | "short" | "long";
export const RATES: Record<RateId, { name: string; sub: string }> = {
  overall: { name: "Overall", sub: "all games" },
  white: { name: "As White", sub: "white only" },
  black: { name: "As Black", sub: "black only" },
  stronger: { name: "Vs stronger", sub: "higher rated" },
  short: { name: "Short games", sub: "≤30 moves" },
  long: { name: "Long games", sub: "40+ moves" },
};

export interface WinRate {
  id: RateId;
  /** Score in %: a win counts 1, a draw ½. Null with no games. */
  rate: number | null;
  games: number;
}

/** Win rates for `username` across six slices of their games. */
export function winRates(games: GameSummary[], username: string): WinRate[] {
  const rows: { side: Color; points: number; moves: number; stronger: boolean }[] = [];
  for (const g of games) {
    const side = colorOf(g, username);
    const out = side && outcomeFor(g.result, side);
    if (!side || !out) continue;
    const mine = side === "w" ? g.white.rating : g.black.rating;
    const theirs = side === "w" ? g.black.rating : g.white.rating;
    rows.push({ side, points: out === "win" ? 1 : out === "draw" ? 0.5 : 0, moves: fullMoves(g.pgn), stronger: !!mine && !!theirs && theirs > mine });
  }
  const slice = (id: RateId, keep: (r: (typeof rows)[number]) => boolean): WinRate => {
    const sub = rows.filter(keep);
    return { id, games: sub.length, rate: sub.length ? Math.round((sub.reduce((a, r) => a + r.points, 0) / sub.length) * 100) : null };
  };
  return [
    slice("overall", () => true),
    slice("white", (r) => r.side === "w"),
    slice("black", (r) => r.side === "b"),
    slice("stronger", (r) => r.stronger),
    slice("short", (r) => r.moves <= 30),
    slice("long", (r) => r.moves >= 40),
  ];
}
