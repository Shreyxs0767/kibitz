import { describe, expect, it } from "vitest";
import { type GameInsight, isFork, summarizeInsights } from "@/lib/analysis/weakness";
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
