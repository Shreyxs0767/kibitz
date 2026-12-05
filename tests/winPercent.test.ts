import { describe, expect, it } from "vitest";
import { cpToWinPercent, formatScore, scoreToWinPercent, winPercentFor } from "@/lib/analysis/winPercent";
import { cp, cpForWhiteWin, mate } from "./helpers";

describe("win %", () => {
  it("is 50% for an equal position", () => expect(cpToWinPercent(0)).toBeCloseTo(50));
  it("goes up with White's advantage", () => {
    expect(cpToWinPercent(100)).toBeGreaterThan(55);
    expect(cpToWinPercent(-100)).toBeLessThan(45);
  });
  it("caps at ±1000 centipawns", () => expect(cpToWinPercent(5000)).toBe(cpToWinPercent(1000)));
  it("treats mate as 100% / 0%", () => {
    expect(scoreToWinPercent(mate(3))).toBe(100);
    expect(scoreToWinPercent(mate(-2))).toBe(0);
  });
  it("flips for Black", () => expect(winPercentFor(cp(100), "b")).toBeCloseTo(100 - cpToWinPercent(100)));
  it("helper inverts the formula", () => expect(cpToWinPercent(cpForWhiteWin(70))).toBeCloseTo(70, 0));
  it("formats scores", () => {
    expect(formatScore(cp(125))).toBe("+1.25");
    expect(formatScore(cp(-40))).toBe("-0.40");
    expect(formatScore(mate(3))).toBe("M3");
    expect(formatScore(mate(-2))).toBe("-M2");
  });
});
