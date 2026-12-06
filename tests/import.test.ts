import { describe, expect, it } from "vitest";
import { chessComPager, fetchChessComGames, fromChessCom, type ChessComApiGame } from "@/lib/import/chesscom";
import { fetchLichessGame, fetchLichessGames, fromLichess, lichessPager, parseLichessInput } from "@/lib/import/lichess";
import { readHeaders, splitPgn, summariseFromPgn } from "@/lib/import/pgnFile";
import { colorOf, ImportError, outcomeFor } from "@/lib/import/types";

const PGN = (w: string, b: string, result = "1-0") =>
  `[Event "Live Chess"]\n[White "${w}"]\n[Black "${b}"]\n[Result "${result}"]\n[WhiteElo "1500"]\n[BlackElo "1480"]\n\n1. e4 {[%clk 0:04:59.9]} 1... e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# ${result}\n`;

function ccGame(over: Partial<ChessComApiGame> = {}): ChessComApiGame {
  return {
    url: "https://www.chess.com/game/live/1",
    uuid: "u1",
    pgn: PGN("Ana", "Bo"),
    rules: "chess",
    time_class: "blitz",
    end_time: 1_700_000_000,
    eco: "https://www.chess.com/openings/Kings-Pawn-Opening-Wayward-Queen-Attack...3.Bc4",
    white: { username: "Ana", rating: 1500, result: "win" },
    black: { username: "Bo", rating: 1480, result: "checkmated" },
    ...over,
  };
}

/** A fake fetch that serves fixed responses by URL prefix. */
function fakeFetch(routes: Record<string, { status?: number; body: unknown }>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    if (!key) return new Response("not found", { status: 404 });
    const { status = 200, body } = routes[key];
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as typeof fetch;
}

describe("PGN files", () => {
  it("splits a file with several games", () => {
    const file = [PGN("A", "B"), PGN("C", "D", "0-1"), PGN("E", "F", "1/2-1/2")].join("\r\n");
    const games = splitPgn(file);
    expect(games).toHaveLength(3);
    expect(readHeaders(games[1]).White).toBe("C");
  });

  it("keeps a single game without headers", () => {
    expect(splitPgn("1. e4 e5 2. Nf3 Nc6")).toEqual(["1. e4 e5 2. Nf3 Nc6"]);
  });

  it("ignores empty chunks and header-only junk", () => {
    expect(splitPgn("\n\n" + PGN("A", "B") + "\n\n\n")).toHaveLength(1);
    expect(splitPgn("")).toEqual([]);
  });

  it("summarises headers", () => {
    const s = summariseFromPgn('[White "?"]\n[Black "Bo"]\n[Result "0-1"]\n[Date "2024.03.09"]\n\n1. e4 0-1', 0);
    expect(s.white.name).toBe("White");
    expect(s.black.name).toBe("Bo");
    expect(s.result).toBe("0-1");
    expect(new Date(s.playedAt!).toISOString().slice(0, 10)).toBe("2024-03-09");
  });
});

describe("results", () => {
  it("works out who played which colour and how it went", () => {
    const g = fromChessCom(ccGame())!;
    expect(colorOf(g, "bo")).toBe("b");
    expect(colorOf(g, "someone")).toBeNull();
    expect(outcomeFor(g.result, "w")).toBe("win");
    expect(outcomeFor(g.result, "b")).toBe("loss");
    expect(outcomeFor("1/2-1/2", "b")).toBe("draw");
  });
});

describe("Chess.com", () => {
  it("reads a game from the API", () => {
    const g = fromChessCom(ccGame())!;
    expect(g.result).toBe("1-0");
    expect(g.speed).toBe("blitz");
    expect(g.opening).toBe("Kings Pawn Opening Wayward Queen Attack");
    expect(g.playedAt).toBe(1_700_000_000_000);
  });

  it("skips variants and games without moves", () => {
    expect(fromChessCom(ccGame({ rules: "chess960" }))).toBeNull();
    expect(fromChessCom(ccGame({ pgn: '[White "A"]\n\n*' }))).toBeNull();
  });

  it("treats draws as draws", () => {
    const g = fromChessCom(ccGame({ white: { username: "A", result: "repetition" }, black: { username: "B", result: "repetition" } }))!;
    expect(g.result).toBe("1/2-1/2");
  });

  it("fetches newest months first until it has enough games", async () => {
    const base = "https://api.chess.com/pub/player/ana/games";
    const fetchFn = fakeFetch({
      [`${base}/archives`]: { body: { archives: [`${base}/2024/01`, `${base}/2024/02`] } },
      [`${base}/2024/02`]: { body: { games: [ccGame({ uuid: "new", end_time: 2 }), ccGame({ uuid: "newer", end_time: 3 })] } },
      [`${base}/2024/01`]: { body: { games: [ccGame({ uuid: "old", end_time: 1 })] } },
    });
    const games = await fetchChessComGames("Ana", { fetchFn, want: 2 });
    expect(games.map((g) => g.id)).toEqual(["newer", "new"]);
    const all = await fetchChessComGames("Ana", { fetchFn, want: 10 });
    expect(all.map((g) => g.id)).toEqual(["newer", "new", "old"]);
  });

  it("pages back through every month until the history runs out", async () => {
    const base = "https://api.chess.com/pub/player/ana/games";
    const fetchFn = fakeFetch({
      [`${base}/archives`]: { body: { archives: [`${base}/2023/12`, `${base}/2024/01`, `${base}/2024/02`] } },
      [`${base}/2024/02`]: { body: { games: [ccGame({ uuid: "feb", end_time: 3 })] } },
      [`${base}/2024/01`]: { body: { games: [] } },
      [`${base}/2023/12`]: { body: { games: [ccGame({ uuid: "dec", end_time: 1 })] } },
    });
    const pager = await chessComPager("Ana", { fetchFn });
    expect((await pager.next(1)).map((g) => g.id)).toEqual(["feb"]);
    expect(pager.done()).toBe(false);
    // An empty month is skipped over on the way to the next game
    expect((await pager.next(1)).map((g) => g.id)).toEqual(["dec"]);
    expect(pager.done()).toBe(true);
  });

  it("explains unknown players and bad names", async () => {
    await expect(fetchChessComGames("nobody_here", { fetchFn: fakeFetch({}) })).rejects.toThrow(/No Chess.com player/);
    await expect(fetchChessComGames("a b")).rejects.toBeInstanceOf(ImportError);
  });

  it("explains network failures", async () => {
    const offline = (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    await expect(fetchChessComGames("ana", { fetchFn: offline })).rejects.toThrow(/Couldn't reach Chess.com/);
  });
});

describe("Lichess", () => {
  it("understands game links, player links and usernames", () => {
    expect(parseLichessInput("https://lichess.org/q7ZvsdUF")).toEqual({ kind: "game", id: "q7ZvsdUF" });
    expect(parseLichessInput("lichess.org/q7ZvsdUFabcd")).toEqual({ kind: "game", id: "q7ZvsdUF" });
    expect(parseLichessInput("https://lichess.org/q7ZvsdUF/black#32")).toEqual({ kind: "game", id: "q7ZvsdUF" });
    expect(parseLichessInput("https://lichess.org/game/export/q7ZvsdUF")).toEqual({ kind: "game", id: "q7ZvsdUF" });
    expect(parseLichessInput("https://lichess.org/@/EricRosen")).toEqual({ kind: "user", name: "EricRosen" });
    expect(parseLichessInput("  EricRosen ")).toEqual({ kind: "user", name: "EricRosen" });
    expect(parseLichessInput("https://lichess.org/tournament")).toBeNull();
    expect(parseLichessInput("not a name!")).toBeNull();
  });

  it("reads games from the API and skips aborted ones and variants", () => {
    const base = {
      id: "abcd1234",
      variant: "standard",
      status: "mate",
      speed: "correspondence",
      winner: "black" as const,
      lastMoveAt: 5,
      players: { white: { aiLevel: 3 }, black: { user: { name: "Bo" }, rating: 1800 } },
      pgn: PGN("Stockfish", "Bo", "0-1"),
    };
    const g = fromLichess(base)!;
    expect(g.white.name).toBe("Stockfish level 3");
    expect(g.result).toBe("0-1");
    expect(g.speed).toBe("daily");
    expect(fromLichess({ ...base, status: "aborted" })).toBeNull();
    expect(fromLichess({ ...base, variant: "atomic" })).toBeNull();
    expect(fromLichess({ ...base, winner: undefined, status: "draw" })!.result).toBe("1/2-1/2");
  });

  it("fetches a single game and a player's games", async () => {
    const line = (id: string) =>
      JSON.stringify({ id, variant: "standard", status: "resign", winner: "white", players: { white: { user: { name: "Ana" } }, black: { user: { name: "Bo" } } }, pgn: PGN("Ana", "Bo") });
    const fetchFn = fakeFetch({
      "https://lichess.org/game/export/q7ZvsdUF": { body: PGN("Ana", "Bo") },
      "https://lichess.org/api/games/user/Ana": { body: `${line("g1")}\n${line("g2")}\n` },
    });
    const one = await fetchLichessGame("q7ZvsdUF", { fetchFn });
    expect(one.white.name).toBe("Ana");
    expect(one.url).toBe("https://lichess.org/q7ZvsdUF");
    expect((await fetchLichessGames("Ana", { fetchFn })).map((g) => g.id)).toEqual(["g1", "g2"]);
    await expect(fetchLichessGame("zzzzzzzz", { fetchFn })).rejects.toThrow(/Couldn't find that Lichess game/);
  });

  it("pages back with 'until', just before the oldest game it has", async () => {
    const line = (id: string, createdAt: number) =>
      JSON.stringify({ id, createdAt, variant: "standard", status: "mate", winner: "white", players: { white: { user: { name: "Ana" } }, black: { aiLevel: 4 } }, pgn: PGN("Ana", "Stockfish") });
    const urls: string[] = [];
    const fetchFn = (async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      const body = url.includes("until=") ? line("g3", 100) : `${line("g1", 300)}\n${line("g2", 200)}\n`;
      return new Response(body);
    }) as typeof fetch;
    const pager = lichessPager("Ana", { fetchFn });
    expect((await pager.next(2)).map((g) => g.black.name)).toEqual(["Stockfish level 4", "Stockfish level 4"]);
    expect(pager.done()).toBe(false);
    expect((await pager.next(2)).map((g) => g.id)).toEqual(["g3"]);
    expect(urls[1]).toContain("until=199");
    expect(pager.done()).toBe(true);
  });
});
