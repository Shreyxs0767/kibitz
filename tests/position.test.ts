import { describe, expect, it } from "vitest";
import { isSacrifice } from "@/lib/analysis/material";
import { movePhases, positionPhase } from "@/lib/analysis/phases";
import { createOpeningBook } from "@/lib/openings/book";
import { parsePgn, parseClock } from "@/lib/game/parse";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

describe("sacrifice detection", () => {
  const fen = "4k3/8/8/3p4/8/8/5N2/4K3 w - - 0 1";
  it("a knight moved where a pawn can take it is a sacrifice", () =>
    expect(isSacrifice(fen, "f2e4", [])).toBe(true));
  it("a quiet safe move is not", () => expect(isSacrifice(fen, "f2h3", [])).toBe(false));
  it("winning a free piece is not", () =>
    expect(isSacrifice("4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1", "d1d5", [])).toBe(false));
  it("giving up material along the engine line is", () =>
    // Qxd5?? is defended by the e6 pawn: exd5, and White is down a queen for a knight
    expect(isSacrifice("4k3/8/4p3/3n4/8/8/8/3QK3 w - - 0 1", "d1d5", ["e6d5", "e1e2"])).toBe(true));
  it("a normal trade is not", () =>
    // Bxc6 dxc6: bishop for knight
    expect(
      isSacrifice("r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3", "b5c6", ["d7c6", "e1g1"]),
    ).toBe(false));
});

describe("game phases", () => {
  it("starts in the opening", () => expect(positionPhase(START, 0)).toBe("opening"));
  it("few pieces left is the endgame", () =>
    expect(positionPhase("4k3/8/2r5/8/8/2B5/8/4K2R w - - 0 40", 80)).toBe("endgame"));
  it("phases never go backwards", () => {
    const end = "4k3/8/2r5/8/8/2B5/8/4K2R w - - 0 40";
    expect(movePhases([START, end, START])).toEqual(["opening", "endgame", "endgame"]);
  });
});

describe("opening book", () => {
  const afterE4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
  const book = createOpeningBook({
    named: { [afterE4.split(" ").slice(0, 4).join(" ")]: ["B00", "King's Pawn Game"] },
    book: [afterE4.split(" ").slice(0, 4).join(" ")],
  });
  it("finds book positions, ignoring move counters", () =>
    expect(book.isBook(afterE4.replace(" 0 1", " 3 9"))).toBe(true));
  it("names openings", () => expect(book.nameAt(afterE4)?.name).toBe("King's Pawn Game"));
  it("unknown positions are not book", () => expect(book.isBook(START)).toBe(false));
});

describe("PGN parsing", () => {
  const pgn = `[White "Alice"]\n[Black "Bob"]\n\n1. e4 {[%clk 0:04:58.5]} e5 {[%clk 0:04:57]} 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0`;
  it("reads moves, players and the result", () => {
    const g = parsePgn(pgn);
    expect(g.moves.map((m) => m.san)).toEqual(["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"]);
    expect(g.headers.White).toBe("Alice");
    expect(g.ending).toBe("checkmate");
    expect(g.moves[0].uci).toBe("e2e4");
  });
  it("reads clock times", () => {
    const g = parsePgn(pgn);
    expect(g.moves[0].clock).toBeCloseTo(298.5);
    expect(g.moves[1].clock).toBe(297);
    expect(g.moves[2].clock).toBeUndefined();
  });
  it("parses clock comments", () => expect(parseClock("[%clk 1:00:05]")).toBe(3605));
  it("rejects nonsense with a friendly message", () =>
    expect(() => parsePgn("hello there")).toThrow(/valid PGN|no moves/));
});
