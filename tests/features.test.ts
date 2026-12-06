import { describe, expect, it } from "vitest";
import { isGoodRetry } from "@/components/review/ReviewScreen";
import { existsSync } from "node:fs";
import { botAvatar, BOTS, chooseMove, LEVELS, strengthFor } from "@/lib/engine/bots";
import { fetchChessComPlayer, fetchLichessPlayer } from "@/lib/import/players";
import { newPuzzleRating } from "@/lib/profile";
import { answerSan, difficultyFor, fromLichess, isCorrect, mainTheme, weakestThemes } from "@/lib/puzzles/lichess";
import { materialOf } from "@/lib/analysis/material";
import { lineToSan, practiceTheme } from "@/lib/analysis/explain";
import { moveSound } from "@/lib/sound";
import type { EngineLine } from "@/lib/analysis/types";

const cp = (value: number, pv: string): EngineLine => ({ score: { type: "cp", value }, pv: [pv], depth: 10 });

describe("chooseMove", () => {
  const lines = [cp(80, "e2e4"), cp(60, "d2d4"), cp(-300, "g2g4")];
  it("a strong bot plays the best line", () => {
    expect(chooseMove(lines, "w", ["e2e4", "d2d4", "g2g4"], { temperature: 0.01, randomRate: 0 }, () => 0.99)).toBe("e2e4");
  });
  it("a random roll picks any legal move", () => {
    expect(chooseMove(lines, "w", ["a2a3"], { temperature: 1, randomRate: 0.5 }, () => 0.1)).toBe("a2a3");
  });
  it("almost never picks a losing line at low temperature", () => {
    let i = 0;
    const seq = [0.9, 0.999]; // no random move, then the top of the weight range
    expect(chooseMove(lines, "w", [], { temperature: 2, randomRate: 0 }, () => seq[i++])).not.toBe("g2g4");
  });
});

describe("newPuzzleRating", () => {
  it("goes up on a solve and down on a miss", () => {
    expect(newPuzzleRating(1200, 1200, true, 50)).toBe(1210);
    expect(newPuzzleRating(1200, 1200, false, 50)).toBe(1190);
  });
  it("moves faster for the first 20 puzzles and never drops below 100", () => {
    expect(newPuzzleRating(1200, 1200, true, 0)).toBe(1220);
    expect(newPuzzleRating(100, 2500, false, 0)).toBe(100);
  });
});

describe("Lichess puzzles", () => {
  // Scholar's mate set-up: after 3...Nf6, White mates with Qxf7#
  const raw = {
    game: { id: "g1", pgn: "e4 e5 Qh5 Nc6 Bc4 Nf6" },
    puzzle: { id: "p1", rating: 900, solution: ["h5f7"], themes: ["mateIn1"] },
  };
  const p = fromLichess(raw);
  it("splits off the opponent's setup move", () => {
    expect(p.setup).toBe("g8f6");
    expect(p.fenBefore.split(" ")[1]).toBe("b");
    expect(p.solution).toEqual(["h5f7"]);
  });
  it("accepts the listed move, or any mate on the last move", () => {
    const fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
    expect(isCorrect(p, 0, fen, "h5f7")).toBe(true);
    expect(isCorrect(p, 0, fen, "h5h7")).toBe(false);
    expect(isCorrect({ ...p, solution: ["c4f7"] }, 0, fen, "h5f7")).toBe(true);
  });
});

describe("review retry", () => {
  const pos = { fen: "", lines: [cp(150, "d2d4"), cp(140, "c2c4"), cp(20, "a2a3")] };
  it("counts moves within 2% of the best as correct", () => {
    expect(isGoodRetry({ bestUci: "d2d4", color: "w" }, pos, "d2d4")).toBe(true);
    expect(isGoodRetry({ bestUci: "d2d4", color: "w" }, pos, "c2c4")).toBe(true);
    expect(isGoodRetry({ bestUci: "d2d4", color: "w" }, pos, "a2a3")).toBe(false);
    expect(isGoodRetry({ bestUci: "d2d4", color: "w" }, pos, "h2h4")).toBe(false);
  });
});

describe("moveSound", () => {
  it("picks the sound from the move", () => {
    expect(moveSound("Qxf7#")).toBe("check");
    expect(moveSound("e8=Q")).toBe("promote");
    expect(moveSound("O-O-O")).toBe("castle");
    expect(moveSound("Nxe5")).toBe("capture");
    expect(moveSound("e4")).toBe("move");
  });
});

describe("player lookups", () => {
  const fake = (routes: Record<string, unknown>) =>
    (async (url: string) => {
      const hit = Object.entries(routes).find(([k]) => String(url).endsWith(k));
      return hit ? new Response(JSON.stringify(hit[1])) : new Response("", { status: 404 });
    }) as typeof fetch;

  it("reads Chess.com ratings", async () => {
    const card = await fetchChessComPlayer("Ana", {
      fetchFn: fake({
        "/player/ana": { username: "ana", avatar: "a.png" },
        "/player/ana/stats": { chess_rapid: { last: { rating: 1500 } }, chess_blitz: { last: { rating: 1400 } } },
      }),
    });
    expect(card.ratings).toEqual([
      { label: "Rapid", rating: 1500 },
      { label: "Blitz", rating: 1400 },
    ]);
  });

  it("reads Lichess ratings for variants they've played", async () => {
    const card = await fetchLichessPlayer("bo", {
      fetchFn: fake({ "/user/bo": { username: "Bo", perfs: { blitz: { games: 10, rating: 1800 }, bullet: { games: 0, rating: 1500 } } } }),
    });
    expect(card.ratings).toEqual([{ label: "Blitz", rating: 1800 }]);
  });

  it("explains an unknown player", async () => {
    await expect(fetchLichessPlayer("nobody", { fetchFn: fake({}) })).rejects.toThrow();
  });
});

describe("bot roster", () => {
  it("keeps the original tuning at its anchor ratings", () => {
    expect(strengthFor(1000)).toEqual({ depth: 4, lines: 5, temperature: 11, randomRate: 0.12 });
    expect(strengthFor(3000)).toEqual({ depth: 18, lines: 1, temperature: 0.01, randomRate: 0 });
  });
  it("gets stronger as the rating goes up", () => {
    for (let i = 1; i < BOTS.length; i++) {
      const [a, b] = [BOTS[i - 1], BOTS[i]];
      expect(b.rating).toBeGreaterThan(a.rating);
      expect(b.depth).toBeGreaterThanOrEqual(a.depth);
      expect(b.randomRate).toBeLessThanOrEqual(a.randomRate);
    }
  });
  it("puts every bot in exactly one level, with a face", () => {
    const counted = LEVELS.reduce((n, l, i) => n + BOTS.filter((b) => b.rating > (i ? LEVELS[i - 1].max : 0) && b.rating <= l.max).length, 0);
    expect(counted).toBe(BOTS.length);
    for (const b of BOTS) expect(existsSync(`public${botAvatar(b.id)}`)).toBe(true);
  });
});

describe("speaking coach", () => {
  it("reads chess notation as words", async () => {
    const { spoken } = await import("@/lib/speech");
    expect(spoken("Nxf3+ is a blunder. Best was O-O.")).toBe("Knight takes f3 check is a blunder. Best was castles kingside.");
    expect(spoken("exd5 wins. e8=Q# mates.")).toBe("e-pawn takes d5 wins. e8 promotes to Queen checkmate mates.");
    expect(spoken("Mate in 3 with Rae1.")).toBe("Mate in 3 with Rook a e1.");
  });

  it("gives a lesson that fits the move", async () => {
    const { coachLesson } = await import("@/lib/analysis/explain");
    expect(coachLesson({ label: "forced", phase: "opening", explanation: "" })).toBeNull();
    expect(coachLesson({ label: "blunder", phase: "middlegame", explanation: "Qd2 is a blunder. It loses your queen." })).toMatch(/blunder check/);
    expect(coachLesson({ label: "mistake", phase: "middlegame", explanation: "h3 is a mistake. It allows mate in 2." })).toMatch(/every check/);
    expect(coachLesson({ label: "inaccuracy", phase: "endgame", explanation: "Kg1 is an inaccuracy." })).toMatch(/king is a fighting piece/);
    expect(coachLesson({ label: "best", phase: "opening", explanation: "Nf3 is the best move." })).toMatch(/develops/);
  });
});

describe("Smart Shuffle helpers", () => {
  it("picks the themes you miss most, ignoring broad ones and one-offs", () => {
    const weak = weakestThemes({
      fork: { tried: 4, missed: 3 },
      pin: { tried: 4, missed: 1 },
      skewer: { tried: 1, missed: 1 }, // too few tries
      crushing: { tried: 9, missed: 9 }, // too broad
      backRankMate: { tried: 3, missed: 0 }, // never missed
    });
    expect(weak).toEqual(["fork", "pin"]);
  });

  it("writes the answer after the setup move, and names the skill", () => {
    const p = {
      id: "x",
      rating: 1000,
      themes: ["short", "fork", "crushing"],
      fenBefore: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      setup: "e2e4",
      solution: ["e7e5"],
      source: "lichess" as const,
    };
    expect(answerSan(p)).toBe("e5");
    expect(mainTheme(p)).toBe("fork");
  });
});

describe("requested fixes", () => {
  it("asks Lichess for puzzles near your puzzle rating", () => {
    expect(difficultyFor(800)).toBe("easiest");
    expect(difficultyFor(1500)).toBe("normal");
    expect(difficultyFor(1700)).toBe("harder");
    expect(difficultyFor(2100)).toBe("hardest");
  });
  it("counts captured pieces and who is ahead", () => {
    // White has taken a knight, Black a pawn: White is +2
    const pieces = [
      ...Array.from({ length: 8 }, () => ({ type: "p" as const, color: "w" as const })).slice(1),
      ...Array.from({ length: 8 }, () => ({ type: "p" as const, color: "b" as const })),
      { type: "n" as const, color: "w" as const },
      { type: "n" as const, color: "w" as const },
      { type: "n" as const, color: "b" as const },
    ];
    const m = materialOf(pieces);
    expect(m.captured.w).toContain("n");
    expect(m.captured.b).toEqual(expect.arrayContaining(["p"]));
    expect(m.lead).toEqual({ w: 2, b: 0 });
  });
  it("writes engine lines as moves and picks a practice theme", () => {
    expect(lineToSan("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", ["e2e4", "e7e5", "g1f3"])).toEqual(["e4", "e5", "Nf3"]);
    expect(practiceTheme({ label: "blunder", phase: "middlegame", explanation: "Nf6 is a blunder. It loses your queen." })).toBe("hangingPiece");
    expect(practiceTheme({ label: "mistake", phase: "endgame", explanation: "Kd2 is a mistake. It makes your position worse." })).toBe("endgame");
  });
});
