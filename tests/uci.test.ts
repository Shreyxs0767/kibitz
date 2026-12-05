import { describe, expect, it } from "vitest";
import { parseInfo } from "@/lib/engine/uci";

describe("UCI info parsing", () => {
  const info = "info depth 16 seldepth 20 multipv 2 score cp 35 nodes 1000 nps 5 time 3 pv e2e4 e7e5 g1f3";
  it("reads depth, multipv, score and line", () => {
    expect(parseInfo(info, "w")).toEqual({
      depth: 16,
      multipv: 2,
      score: { type: "cp", value: 35 },
      pv: ["e2e4", "e7e5", "g1f3"],
    });
  });
  it("converts Black-to-move scores to White's view", () => {
    expect(parseInfo(info, "b")?.score).toEqual({ type: "cp", value: -35 });
    expect(parseInfo("info depth 9 multipv 1 score mate 2 pv d8h4", "b")?.score).toEqual({
      type: "mate",
      value: -2,
    });
  });
  it("ignores lines without a pv and bound scores", () => {
    expect(parseInfo("info depth 5 currmove e2e4", "w")).toBeNull();
    expect(parseInfo("info depth 5 multipv 1 score cp 10 lowerbound pv e2e4", "w")).toBeNull();
  });
});
