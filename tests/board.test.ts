import { describe, expect, it } from "vitest";
import { checkedKing, squareXY, trackPieces } from "@/lib/board/pieces";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const at = (frame: ReturnType<typeof trackPieces>[number], sq: string) => frame.find((p) => p.square === sq);

describe("piece tracking", () => {
  it("keeps the same id as a piece moves", () => {
    const frames = trackPieces(START, ["e2e4"]);
    expect(at(frames[1], "e4")?.id).toBe(at(frames[0], "e2")?.id);
  });
  it("removes captured pieces", () => {
    const frames = trackPieces(START, ["e2e4", "d7d5", "e4d5"]);
    expect(frames[3]).toHaveLength(31);
    expect(at(frames[3], "d5")?.color).toBe("w");
  });
  it("moves the rook when castling", () => {
    const frames = trackPieces(START, ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6", "e1g1"]);
    const last = frames[7];
    expect(at(last, "g1")?.type).toBe("k");
    expect(at(last, "f1")?.type).toBe("r");
    expect(at(last, "f1")?.id).toBe(at(frames[0], "h1")?.id);
  });
  it("handles en passant", () => {
    const frames = trackPieces(START, ["e2e4", "a7a6", "e4e5", "d7d5", "e5d6"]);
    expect(at(frames[5], "d5")).toBeUndefined();
    expect(frames[5]).toHaveLength(31);
  });
  it("handles promotion", () => {
    const frames = trackPieces("8/P6k/8/8/8/8/8/K7 w - - 0 1", ["a7a8q"]);
    expect(at(frames[1], "a8")?.type).toBe("q");
  });
});

describe("board helpers", () => {
  it("maps squares to screen positions", () => {
    expect(squareXY("a1", false)).toEqual({ x: 0, y: 7 });
    expect(squareXY("a1", true)).toEqual({ x: 7, y: 0 });
  });
  it("finds a king in check", () =>
    expect(checkedKing("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3")).toBe("e1"));
});
