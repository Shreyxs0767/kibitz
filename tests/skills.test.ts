import { describe, expect, it } from "vitest";
import { fullMoves, gradeOf, skillProfile, winRates } from "@/lib/analysis/skills";
import type { GameInsight } from "@/lib/analysis/weakness";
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
