import { describe, expect, it } from "vitest";
import { classifyMove, type MoveContext } from "@/lib/analysis/classify";
import { cp, cpForWhiteWin, line, mate, pos } from "./helpers";

/** White to move. Best move "e2e4" gives `best` win %; the played move gives `played` win %. */
function ctx(opts: {
  best: number;
  played: number;
  second?: number;
  uci?: string;
  color?: "w" | "b";
  extra?: Partial<MoveContext>;
}): MoveContext {
  const color = opts.color ?? "w";
  const toWhite = (w: number) => (color === "w" ? w : 100 - w);
  const lines = [line(cp(cpForWhiteWin(toWhite(opts.best))), ["e2e4"])];
  if (opts.second !== undefined) lines.push(line(cp(cpForWhiteWin(toWhite(opts.second))), ["d2d4"]));
  return {
    color,
    uci: opts.uci ?? "g1f3",
    before: pos(...lines),
    after: pos(line(cp(cpForWhiteWin(toWhite(opts.played))))),
    legalMoves: 20,
    inBook: false,
    previousLabel: null,
    sacrifice: false,
    recapture: false,
    ...opts.extra,
  };
}

const label = (c: MoveContext) => classifyMove(c).label;

describe("move labels", () => {
  it("Forced: only one legal move", () =>
    expect(label(ctx({ best: 50, played: 20, extra: { legalMoves: 1 } }))).toBe("forced"));

  it("Book: position is in the openings book", () =>
    expect(label(ctx({ best: 50, played: 48, extra: { inBook: true } }))).toBe("book"));

  it("Best: the engine's top move", () => expect(label(ctx({ best: 55, played: 40, uci: "e2e4" }))).toBe("best"));
  it("Best: loses less than 0.6%", () => expect(label(ctx({ best: 55, played: 54.7 }))).toBe("best"));
  it("Excellent: loses up to 2%", () => expect(label(ctx({ best: 55, played: 53.5 }))).toBe("excellent"));
  it("Good: loses up to 5%", () => expect(label(ctx({ best: 55, played: 51 }))).toBe("good"));
  it("Inaccuracy: loses up to 10%", () => expect(label(ctx({ best: 55, played: 47 }))).toBe("inaccuracy"));
  it("Mistake: loses up to 20%", () => expect(label(ctx({ best: 55, played: 40 }))).toBe("mistake"));
  it("Blunder: loses more than 20%", () => expect(label(ctx({ best: 55, played: 25 }))).toBe("blunder"));

  it("works from Black's point of view", () => {
    expect(label(ctx({ best: 55, played: 25, color: "b" }))).toBe("blunder");
    expect(label(ctx({ best: 55, played: 54.8, color: "b" }))).toBe("best");
  });

  it("Brilliant: a best-move sacrifice that keeps a good position", () =>
    expect(label(ctx({ best: 60, played: 60, uci: "e2e4", extra: { sacrifice: true } }))).toBe("brilliant"));
  it("not Brilliant when the game was already completely won", () =>
    expect(label(ctx({ best: 95, played: 95, uci: "e2e4", extra: { sacrifice: true } }))).toBe("best"));
  it("not Brilliant when the sacrifice leaves you losing", () =>
    expect(label(ctx({ best: 30, played: 30, uci: "e2e4", extra: { sacrifice: true } }))).toBe("best"));
  it("not Brilliant when the sacrifice is a mistake", () =>
    expect(label(ctx({ best: 60, played: 45, extra: { sacrifice: true } }))).toBe("mistake"));

  it("Great: the only good move (15%+ gap to the second-best)", () =>
    expect(label(ctx({ best: 60, played: 60, second: 40, uci: "e2e4" }))).toBe("great"));
  it("not Great when the second-best move is close", () =>
    expect(label(ctx({ best: 60, played: 60, second: 52, uci: "e2e4" }))).toBe("best"));
  it("not Great for a simple recapture", () =>
    expect(label(ctx({ best: 60, played: 60, second: 20, uci: "e2e4", extra: { recapture: true } }))).toBe(
      "best",
    ));

  it("Miss: failing to punish the opponent's blunder while winning", () =>
    expect(label(ctx({ best: 85, played: 55, extra: { previousLabel: "blunder" } }))).toBe("miss"));
  it("Miss needs the opponent to have erred first", () =>
    expect(label(ctx({ best: 85, played: 55 }))).toBe("blunder"));
  it("a move that turns winning into losing is still a Blunder", () =>
    expect(label(ctx({ best: 85, played: 15, extra: { previousLabel: "mistake" } }))).toBe("blunder"));

  it("checkmate is always Best", () => {
    const c = ctx({ best: 100, played: 0, uci: "d1h5", extra: { ending: "checkmate", after: null } });
    c.before = pos(line(mate(1), ["d1f7"]));
    expect(classifyMove(c).label).toBe("best");
    expect(classifyMove(c).accuracy).toBe(100);
  });

  it("reports win % lost and accuracy", () => {
    const r = classifyMove(ctx({ best: 60, played: 40 }));
    expect(r.loss).toBeCloseTo(20, 0);
    expect(r.accuracy).toBeLessThan(50);
    expect(r.bestUci).toBe("e2e4");
  });

  it("Book moves keep 100% accuracy", () =>
    expect(classifyMove(ctx({ best: 55, played: 45, extra: { inBook: true } })).accuracy).toBe(100));

  it("checkmate is never labelled Great", () => {
    const c = ctx({ best: 100, played: 100, second: 60, uci: "e2e4", extra: { ending: "checkmate", after: null } });
    c.before = pos(line(mate(1), ["e2e4"]), line(cp(300), ["d2d4"]));
    expect(classifyMove(c).label).toBe("best");
  });

  it("Brilliant: a sacrifice that is the only way to force mate, even when already winning", () => {
    const c = ctx({ best: 100, played: 100, uci: "e2e4", extra: { sacrifice: true } });
    c.before = pos(line(mate(2), ["e2e4"]), line(cp(700), ["d2d4"]));
    c.after = pos(line(mate(1), ["a7a6"]));
    expect(classifyMove(c).label).toBe("brilliant");
  });

  it("not Brilliant when other moves also force mate", () => {
    const c = ctx({ best: 100, played: 100, uci: "e2e4", extra: { sacrifice: true } });
    c.before = pos(line(mate(2), ["e2e4"]), line(mate(3), ["d2d4"]));
    c.after = pos(line(mate(1), ["a7a6"]));
    expect(classifyMove(c).label).not.toBe("brilliant");
  });
});
