import { describe, expect, it } from "vitest";
import { explainMove } from "@/lib/analysis/explain";
import { buildReview } from "@/lib/analysis/review";
import { parsePgn } from "@/lib/game/parse";
import { createOpeningBook, positionKey } from "@/lib/openings/book";
import { cp, line, mate, pos } from "./helpers";

describe("coach explanations", () => {
  it("explains a blunder that allows mate", () => {
    // 1.e4 e5 2.Bc4 Nc6 3.Qh5 and now Black plays Nf6?? allowing Qxf7#
    const fenBefore = "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3";
    const fenAfter = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
    const text = explainMove({
      san: "Nf6",
      uci: "g8f6",
      color: "b",
      label: "blunder",
      fenBefore,
      fenAfter,
      before: pos(line(cp(-20), ["g7g6"])),
      after: pos(line(mate(1), ["h5f7"])),
      bestSan: "g6",
      winBest: 48,
      winPlayed: 0,
    });
    expect(text).toBe("Nf6 is a blunder. It allows mate in 1. Best was g6.");
  });

  it("explains a move that hangs a piece", () => {
    const text = explainMove({
      san: "Qd5",
      uci: "d1d5",
      color: "w",
      label: "blunder",
      fenBefore: "4k3/8/4p3/8/8/8/8/3QK3 w - - 0 1",
      fenAfter: "4k3/8/4p3/3Q4/8/8/8/4K3 b - - 1 1",
      before: pos(line(cp(800), ["d1d2"])),
      after: pos(line(cp(-50), ["e6d5", "e1e2"])),
      bestSan: "Qd2",
      winBest: 95,
      winPlayed: 45,
    });
    expect(text).toBe("Qd5 is a blunder. It loses your queen. Best was Qd2.");
  });
});

describe("coach explanations: trades", () => {
  it("doesn't call a fair trade a loss", () => {
    // Bxf3 Qxf3: bishop for knight
    const text = explainMove({
      san: "Bxf3",
      uci: "g4f3",
      color: "b",
      label: "inaccuracy",
      fenBefore: "rn1qkbnr/ppp2ppp/3p4/4P3/6b1/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 4",
      fenAfter: "rn1qkbnr/ppp2ppp/3p4/4P3/8/5b2/PPP2PPP/RNBQKB1R w KQkq - 0 5",
      before: pos(line(cp(80), ["b8d7"])),
      after: pos(line(cp(170), ["d1f3", "d6e5"])),
      bestSan: "Nd7",
      winBest: 43,
      winPlayed: 35,
    });
    expect(text).not.toMatch(/loses/);
    expect(text).toMatch(/Best was Nd7/);
  });
});

describe("coach explanations: unfinished trades", () => {
  it("doesn't count a queen trade later in the line as losing the queen", () => {
    // 9...b5? 10.Nxb5 Qb4+ 11.Nc3 Qxb3 12.axb3: Black just loses the b-pawn
    const text = explainMove({
      san: "b5",
      uci: "b7b5",
      color: "b",
      label: "inaccuracy",
      fenBefore: "rn2kb1r/pp2qppp/2p2n2/4p1B1/2B1P3/1QN5/PPP2PPP/R3K2R b KQkq - 1 9",
      fenAfter: "rn2kb1r/p3qppp/2p2n2/1p2p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq - 0 10",
      before: pos(line(cp(300), ["b8a6"])),
      after: pos(line(cp(463), ["c3b5", "e7b4", "b5c3", "b4b3", "a2b3"])),
      bestSan: "Na6",
      winBest: 25,
      winPlayed: 15,
    });
    expect(text).toBe("b5 is an inaccuracy. It loses a pawn. Best was Na6.");
  });
});

describe("full review", () => {
  const game = parsePgn("1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0");
  // fake engine output: roughly equal until Black's Nf6?? (mate in 1 for White)
  const analyses = game.moves.map((m, i) => {
    if (i === 5) return pos(line(cp(-30), ["g7g6"]), line(cp(150), ["d8e7"]));
    if (i === 6) return pos(line(mate(1), ["h5f7"]));
    return pos(line(cp(30), [m.uci]), line(cp(20), ["a2a3"]));
  });
  analyses.push(null as never);
  const book = createOpeningBook({
    named: { [positionKey(game.moves[0].fenAfter)]: ["B00", "King's Pawn Game"] },
    book: [positionKey(game.moves[0].fenAfter), positionKey(game.moves[1].fenAfter)],
  });
  const review = buildReview(game, analyses, book);

  it("labels every move", () => {
    expect(review.moves.map((m) => m.label)).toEqual([
      "book",
      "book",
      "best",
      "best",
      "best",
      "blunder",
      "best",
    ]);
  });
  it("names the opening", () => expect(review.opening?.name).toBe("King's Pawn Game"));
  it("explains the blunder and the mate", () => {
    expect(review.moves[5].explanation).toBe("Nf6 is a blunder. It allows mate in 1. Best was g6.");
    expect(review.moves[6].explanation).toBe("Qxf7# is checkmate. Game over!");
  });
  it("summarises both players", () => {
    expect(review.players.w.accuracy!).toBeGreaterThan(review.players.b.accuracy!);
    expect(review.players.b.counts.blunder).toBe(1);
    expect(review.players.w.estimatedRating).toBeGreaterThan(0);
  });
  it("marks the blunder as a key moment", () => expect(review.keyMoments).toContain(5));
});
