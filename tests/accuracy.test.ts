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
    const r = gameAccuracy(moves);
    expect(r.w!).toBeGreaterThan(r.b!);
    expect(r.w!).toBeLessThanOrEqual(100);
  });
  it("doesn't let one blunder sink an otherwise clean game", () => {
    // 20 moves each: Black plays well except one inaccuracy and one blunder at move 10
    const moves = Array.from({ length: 40 }, (_, i) => ({
      color: (i % 2 ? "b" : "w") as "w" | "b",
      accuracy: i === 19 ? 5 : i === 9 ? 70 : 92,
    }));
    const r = gameAccuracy(moves);
    expect(r.b!).toBeGreaterThan(70);
    expect(r.b!).toBeLessThan(r.w!);
  });
  it("estimates higher ratings for higher accuracy", () => {
    expect(estimateRating(90)).toBeGreaterThan(estimateRating(70));
    expect(estimateRating(70)).toBe(800);
  });
  it("starts 'played like' from the player's own rating", () => {
    expect(estimateRating(90, 400)).toBe(900); // great game for a 400, but still near 400
    expect(estimateRating(90, 2000)).toBe(2250);
    expect(estimateRating(74, 1200)).toBe(1200); // typical accuracy keeps the rating
    expect(estimateRating(30, 1500)).toBe(1000); // one game moves it at most 500
    expect(estimateRating(99, 300)).toBe(800);
  });
});
