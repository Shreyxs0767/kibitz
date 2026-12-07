import { describe, expect, it } from "vitest";
import { fullMoves, gradeOf, skillProfile, winRates } from "@/lib/analysis/skills";
import { type GameInsight, timeScore } from "@/lib/analysis/weakness";
import { parsePgn as parsePgnSafe } from "@/lib/game/parse";
import type { GameSummary } from "@/lib/import/types";

const insight = (accuracy: number, weak: GameInsight["weak"] = {}): GameInsight => ({
  id: String(Math.random()),
  date: 0,
  title: "",
  side: "w",
  accuracy,
  phase: { opening: 90, middlegame: accuracy, endgame: null },
  errors: 0,
  weak,
});

describe("skillProfile", () => {
  it("scores phases from accuracy and habits from slips per game", () => {
    const s = Object.fromEntries(skillProfile([insight(80, { hanging: 1 }), insight(70, { missedFork: 2 }), insight(90)]).map((x) => [x.id, x.score]));
    expect(s.opening).toBe(90);
    expect(s.middlegame).toBe(80);
    expect(s.endgame).toBeNull();
    expect(s.safety).toBe(75); // 1/3 slip a game
    expect(s.tactics).toBe(50); // 2/3 slip a game, weighted 1.5
    expect(s.consistency).toBe(67); // spread of about 8.2 points
  });
  it("is empty with no games", () => {
    expect(skillProfile([]).every((s) => s.score === null)).toBe(true);
  });
  it("grades scores", () => {
    expect([gradeOf(80), gradeOf(60), gradeOf(30)]).toEqual(["strong", "developing", "weak"]);
  });
});

describe("winRates", () => {
  const game = (white: string, black: string, result: GameSummary["result"], moves: number, wr = 1500, br = 1500): GameSummary => ({
    id: String(Math.random()),
    source: "chesscom",
    white: { name: white, rating: wr },
    black: { name: black, rating: br },
    result,
    pgn: `[White "${white}"]\n\n` + Array.from({ length: moves }, (_, i) => `${i + 1}. e4 {[%clk 0:03:00.1]} e5`).join(" "),
  });
  it("splits wins by colour, opponent strength and game length; draws count half", () => {
    const r = Object.fromEntries(
      winRates(
        [game("me", "a", "1-0", 20), game("b", "me", "1-0", 45, 1600, 1500), game("me", "c", "1/2-1/2", 35, 1500, 1700), game("x", "y", "1-0", 10)],
        "Me",
      ).map((x) => [x.id, x]),
    );
    expect(r.overall).toMatchObject({ games: 3, rate: 50 });
    expect(r.white).toMatchObject({ games: 2, rate: 75 });
    expect(r.black).toMatchObject({ games: 1, rate: 0 });
    expect(r.stronger).toMatchObject({ games: 2, rate: 25 });
    expect(r.short).toMatchObject({ games: 1, rate: 100 });
    expect(r.long).toMatchObject({ games: 1, rate: 0 });
  });
  it("counts moves without being fooled by clock comments", () => {
    expect(fullMoves(game("a", "b", "1-0", 37).pgn)).toBe(37);
  });
});

describe("conversion, resourcefulness and time", () => {
  const g = (extra: Partial<GameInsight>): GameInsight => ({ ...insight(80), ...extra });
  it("scores won-when-winning and saved-when-losing", () => {
    const s = Object.fromEntries(
      skillProfile([
        g({ result: "win", peak: 90, low: 40 }),
        g({ result: "draw", peak: 85, low: 10 }),
        g({ result: "loss", peak: 60, low: 5 }),
        g({ result: "win", peak: 95, low: 15, time: 80 }),
        g({ time: 40 }), // an older record: counts for time only
      ]).map((x) => [x.id, x.score]),
    );
    expect(s.conversion).toBe(67); // 2 wins of 3 winning games
    expect(s.resourcefulness).toBe(67); // 2 of 3 losing games not lost
    expect(s.time).toBe(60);
  });
  it("leaves them empty without the new data", () => {
    const s = Object.fromEntries(skillProfile([insight(80), insight(70)]).map((x) => [x.id, x.score]));
    expect([s.conversion, s.resourcefulness, s.time]).toEqual([null, null, null]);
  });
  it("reads the clock: time trouble lowers it, a loss on time zeroes it", () => {
    const clock = (t: number) => `{[%clk 0:${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}]}`;
    const shuffle = [["Nf3", "Nf6"], ["Ng1", "Ng8"]];
    const pgn =
      `[White "a"]\n[Black "b"]\n[Result "0-1"]\n[Termination "b won on time"]\n\n` +
      [180, 170, 150, 100, 60, 30, 15, 10, 5, 2].map((t, i) => `${i + 1}. ${shuffle[i % 2][0]} ${clock(t)} ${shuffle[i % 2][1]}`).join(" ");
    const game = parsePgnSafe(pgn);
    expect(timeScore(game, "w", "loss")).toBe(0);
    expect(timeScore(game, "w", "win")).toBe(60); // 4 of 10 moves under 18s
  });
});
