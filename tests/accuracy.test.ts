import { describe, expect, it } from "vitest";
import { estimateRating, gameAccuracy, moveAccuracy } from "@/lib/analysis/accuracy";

describe("accuracy", () => {
  it("is 100 for a move that loses nothing", () => expect(moveAccuracy(60, 60)).toBe(100));
  it("drops as more win % is lost", () => {
    expect(moveAccuracy(60, 50)).toBeLessThan(moveAccuracy(60, 58));
    expect(moveAccuracy(80, 10)).toBeLessThan(10);
  });
  it("never goes below 0", () => expect(moveAccuracy(100, 0)).toBeGreaterThanOrEqual(0));
  it("gives each player a game accuracy", () => {
    const moves = [
      { color: "w" as const, accuracy: 100 },
      { color: "b" as const, accuracy: 40 },
      { color: "w" as const, accuracy: 90 },
      { color: "b" as const, accuracy: 60 },
    ];
    const r = gameAccuracy(moves, [50, 50, 70, 68, 75]);
    expect(r.w!).toBeGreaterThan(r.b!);
    expect(r.w!).toBeLessThanOrEqual(100);
  });
  it("doesn't let one blunder sink an otherwise clean game", () => {
    // 20 moves each: Black plays well except one inaccuracy and one blunder at move 10
    const moves = Array.from({ length: 40 }, (_, i) => ({
      color: (i % 2 ? "b" : "w") as "w" | "b",
      accuracy: i === 19 ? 5 : i === 9 ? 70 : 92,
    }));
    const wp = Array.from({ length: 41 }, (_, i) => (i < 20 ? 52 : 90));
    const r = gameAccuracy(moves, wp);
    expect(r.b!).toBeGreaterThan(75);
    expect(r.b!).toBeLessThan(r.w!);
  });
  it("estimates higher ratings for higher accuracy", () => {
    expect(estimateRating(90)).toBeGreaterThan(estimateRating(70));
    expect(estimateRating(70)).toBe(1350);
  });
});
