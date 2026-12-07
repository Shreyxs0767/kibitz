import { describe, expect, it, vi } from "vitest";
import { gameKey, gamePlayedAt, type GameInsight, insightTime, isFork, summarizeInsights } from "@/lib/analysis/weakness";
import { engineCount, gamesToAnalyse } from "@/lib/engine/batch";
import { bestMoveIdea } from "@/lib/analysis/explain";
import { recordInsight } from "@/lib/profile";
import { parsePgn } from "@/lib/game/parse";
import { OPERA_GAME } from "@/lib/game/samples";
import { gameToPgn, readShareHash, shareLink } from "@/lib/share";

describe("share links", () => {
  it("round-trips a game, side and move through the link", async () => {
    const game = parsePgn(OPERA_GAME);
    const url = await shareLink(game, "b", 12, "https://kibitz.test");
    expect(url.startsWith("https://kibitz.test/review#g=")).toBe(true);
    const back = await readShareHash(new URL(url).hash);
    expect(back?.side).toBe("b");
    expect(back?.ply).toBe(12);
    const again = parsePgn(back!.pgn);
    expect(again.moves.map((m) => m.san)).toEqual(game.moves.map((m) => m.san));
    expect(again.headers.White).toBe(game.headers.White);
  });

  it("keeps a custom start position", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 7";
    const pgn = gameToPgn(parsePgn(`[SetUp "1"]\n[FEN "${fen}"]\n\n7... Kd7 8. e4 *`));
    expect(pgn).toContain(`[FEN "${fen}"]`);
    expect(parsePgn(pgn).moves.map((m) => m.san)).toEqual(["Kd7", "e4"]);
  });

  it("rejects a broken link", async () => {
    expect(await readShareHash("#g=not-a-game")).toBeNull();
    expect(await readShareHash("#nothing")).toBeNull();
  });
});

describe("isFork", () => {
  it("spots a knight fork of king and rook", () => {
    // Nc7+ hits the king on e8 and the rook on a8
    expect(isFork("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1", "b5c7")).toBe(true);
  });
  it("ignores a single attack", () => {
    expect(isFork("4k3/8/8/1N6/8/8/8/4K3 w - - 0 1", "b5c7")).toBe(false);
  });
});

describe("summarizeInsights", () => {
  const g = (weak: GameInsight["weak"], accuracy: number): GameInsight => ({
    id: String(Math.random()),
    date: 0,
    title: "",
    side: "w",
    accuracy,
    phase: { opening: accuracy, middlegame: null, endgame: 50 },
    errors: 1,
    weak,
  });
  it("totals weaknesses over the newest n games, most frequent first", () => {
    const all = [g({ hanging: 2, endgame: 1 }, 80), g({ hanging: 1, missedFork: 3 }, 70), g({ missedFork: 5 }, 60)];
    const two = summarizeInsights(all, 2);
    expect(two.games).toBe(2);
    expect(two.weaknesses[0]).toMatchObject({ id: "hanging", count: 3 });
    expect(two.weaknesses.find((w) => w.id === "missedFork")?.count).toBe(3);
    expect(two.accuracy).toBe(75);
    expect(two.phase.middlegame).toBeNull();
    expect(two.trend).toEqual([70, 80]);
  });
});

describe("gamesToAnalyse", () => {
  it("skips games already on the dashboard and broken PGNs", () => {
    const mem = new Map<string, string>();
    vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} });
    vi.stubGlobal("localStorage", { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v) });
    const a = `[White "A"]\n[Black "B"]\n\n1. e4 e5 *`;
    const b = `[White "C"]\n[Black "D"]\n\n1. d4 d5 *`;
    const c = `[White "E"]\n[Black "F"]\n\n1. c4 c5 *`;
    recordInsight({ id: `${gameKey(parsePgn(b))}|w`, date: 0, title: "", side: "w", accuracy: null, phase: { opening: null, middlegame: null, endgame: null }, errors: 0, weak: {}, result: "win" });
    const todo = gamesToAnalyse([
      { pgn: a, side: "w" },
      { pgn: b, side: "w" },
      { pgn: "not chess", side: "b" },
      { pgn: c, side: "b" },
    ]);
    expect(todo.map((t) => t.game.headers.White)).toEqual(["A", "E"]);
    // A record saved before the skill fields existed gets re-checked, without counting as a new review
    recordInsight({ id: `${gameKey(parsePgn(a))}|w`, date: 0, title: "", side: "w", accuracy: null, phase: { opening: null, middlegame: null, endgame: null }, errors: 0, weak: {} });
    expect(gamesToAnalyse([{ pgn: a, side: "w" }])).toMatchObject([{ fresh: false }]);
    vi.unstubAllGlobals();
  });
});

describe("bestMoveIdea", () => {
  it("names a free capture", () => {
    expect(bestMoveIdea("4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1", "d2d5")).toMatch(/Win the queen on d5/);
  });
  it("names a fork", () => {
    expect(bestMoveIdea("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1", "b5c7")).toMatch(/fork/);
  });
  it("names a forced mate from the line", () => {
    expect(bestMoveIdea("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", "a1a8", ["Ra8#"])).toMatch(/checkmate/);
  });
});

describe("batch helpers", () => {
  it("runs one engine per spare core, at most 4", () => {
    expect(engineCount(40, 8)).toBe(4);
    expect(engineCount(40, 2)).toBe(1);
    expect(engineCount(2, 8)).toBe(2);
  });
  it("reads when a game was played, and sorts old insights by the date in their id", () => {
    const g = parsePgn(`[White "A"]\n[Black "B"]\n[UTCDate "2024.05.01"]\n[UTCTime "12:30:00"]\n\n1. e4 *`);
    expect(gamePlayedAt(g)).toBe(Date.UTC(2024, 4, 1, 12, 30));
    expect(gamePlayedAt(parsePgn("1. e4 *"))).toBeNull();
    const base = { title: "", side: "w" as const, accuracy: null, phase: { opening: null, middlegame: null, endgame: null }, errors: 0, weak: {} };
    expect(insightTime({ ...base, id: "A|B|2023.01.02|10|e2e4|w", date: 5 })).toBe(Date.UTC(2023, 0, 2));
    expect(insightTime({ ...base, id: "x", date: 5 })).toBe(5);
  });
});
