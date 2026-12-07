import { describe, expect, it } from "vitest";
import { trackPieces } from "@/lib/board/pieces";
import { BLOG_POSTS } from "@/lib/content/blog";
import { OPERA_GAME } from "@/lib/game/samples";
import { checkPgn, describeGame, timeControlLabel } from "@/lib/import/pgnCheck";

describe("timeControlLabel", () => {
  it("reads the common formats", () => {
    expect(timeControlLabel("600+5")).toBe("10 min + 5 s");
    expect(timeControlLabel("180")).toBe("3 min");
    expect(timeControlLabel("1/259200")).toBe("Daily");
    expect(timeControlLabel("-")).toBeUndefined();
    expect(timeControlLabel(undefined)).toBeUndefined();
  });
});

describe("describeGame", () => {
  it("reads the Opera Game", () => {
    const f = describeGame(OPERA_GAME);
    expect(f.result).toBe("1-0");
    expect(f.moves).toBe(17);
    expect(f.white).toMatch(/Morphy/);
  });

  it("fills in missing names and works out a mate result", () => {
    const f = describeGame("1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#");
    expect(f).toMatchObject({ white: "White", black: "Black", result: "1-0", moves: 4 });
  });

  it("throws on illegal moves", () => {
    expect(() => describeGame("1. e4 e5 2. Ke3 Kd8 3. Qxh8")).toThrow();
  });
});

describe("checkPgn", () => {
  it("explains empty and non-chess input", () => {
    expect(checkPgn("  ")).toMatchObject({ ok: false });
    expect(checkPgn("", "file")).toEqual({ ok: false, error: "That file is empty." });
    expect(checkPgn("hello there")).toMatchObject({ ok: false });
  });

  it("splits a file with two games", () => {
    const two = `${OPERA_GAME}\n\n${OPERA_GAME}`;
    const r = checkPgn(two, "file");
    expect(r.ok && r.games.length).toBe(2);
  });
});

describe("blog boards", () => {
  it("every article position is a legal FEN", () => {
    for (const p of BLOG_POSTS) if (p.board) expect(trackPieces(p.board.fen, [])[0].length).toBeGreaterThan(0);
  });
});
