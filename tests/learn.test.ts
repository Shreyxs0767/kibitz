import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { convertRating } from "@/lib/learn/ratings";
import { CLASSICS, classicPgn } from "@/lib/learn/classics";
import { parsePgn } from "@/lib/game/parse";

describe("classic games", () => {
  it.each(CLASSICS.map((c) => [c.id, c] as const))("%s is a legal game", (_, c) => {
    const game = parsePgn(classicPgn(c));
    expect(game.moves.length).toBeGreaterThan(10);
    const last = game.moves.at(-1)!.san;
    // Games that end in mate must actually be mate
    if (c.moves.includes("#")) expect(last.endsWith("#")).toBe(true);
  });
});

describe("convertRating", () => {
  it("returns the same value within one pool", () => {
    expect(convertRating(1500, "ccRapid", "ccRapid")).toBe(1500);
  });
  it("converts both ways along the same row", () => {
    expect(convertRating(1740, "liRapid", "ccRapid")).toBe(1420);
  });
  it("matches the ChessGoals survey rows", () => {
    expect(convertRating(1995, "ccRapid", "fide")).toBe(1965);
    expect(convertRating(1420, "ccRapid", "liRapid")).toBe(1740);
    expect(convertRating(2000, "ccBlitz", "uscf")).toBe(1890);
  });
  it("interpolates between rows and rounds to 5", () => {
    expect(convertRating(1950, "ccBlitz", "fide")).toBe(1940);
  });
  it("refuses to guess outside the survey", () => {
    expect(convertRating(1200, "ccRapid", "fide")).toBeNull();
    expect(convertRating(3400, "ccRapid", "fide")).toBeNull();
  });
  it("never decreases as the rating goes up", () => {
    for (let r = 1100; r < 2950; r += 50) expect(convertRating(r + 50, "ccBlitz", "fide")!).toBeGreaterThanOrEqual(convertRating(r, "ccBlitz", "fide")!);
  });
});

it("the Learn hub preview shows the Immortal Game's final position", () => {
  const immortal = CLASSICS.find((c) => c.id === "immortal")!;
  const chess = new Chess();
  chess.loadPgn(classicPgn(immortal));
  expect(chess.fen()).toBe("r1bk3r/p2pBpNp/n4n2/1p1NP2P/6P1/3P4/P1P1K3/q5b1 b - - 1 23");
});
