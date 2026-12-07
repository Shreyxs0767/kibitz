import { describe, expect, it, vi } from "vitest";
import { mergeData, type CloudData } from "@/lib/cloud";
import type { GameInsight } from "@/lib/analysis/weakness";
import { insightsStore, mistakesStore, profileStore, resetAllProgress, statsStore, trainingStore, type SavedMistake, type Stats } from "@/lib/profile";

const stats = (over: Partial<Stats> = {}): Stats => ({
  reviews: 0,
  puzzleRating: 1200,
  puzzlesSolved: 0,
  puzzlesFailed: 0,
  streak: 0,
  bestDash: 0,
  bot: { won: 0, lost: 0, drawn: 0 },
  bots: {},
  ...over,
});

const mistake = (id: string, date: number, solved?: boolean): SavedMistake => ({
  id,
  fen: id,
  best: "e2e4",
  played: "a3",
  label: "blunder",
  side: "w",
  game: "g",
  date,
  solved,
});

const data = (over: Partial<CloudData> = {}): CloudData => ({
  profile: { onboarded: true },
  stats: stats(),
  mistakes: [],
  insights: [],
  training: { themes: {}, bestShuffle: 0, bestSmartDash: 0 },
  ...over,
});

const insight = (id: string, played: number): GameInsight => ({
  id,
  date: played,
  played,
  title: id,
  side: "w",
  accuracy: 80,
  phase: { opening: 80, middlegame: 80, endgame: null },
  errors: 1,
  weak: {},
  result: "win",
});

describe("mergeData", () => {
  it("keeps this device's data when the account is new", () => {
    const local = data({ stats: stats({ reviews: 3 }) });
    expect(mergeData(local, null)).toBe(local);
  });

  it("never loses progress made on either device", () => {
    const merged = mergeData(
      data({ stats: stats({ reviews: 5, bestDash: 9, bot: { won: 1, lost: 4, drawn: 0 } }) }),
      { stats: stats({ reviews: 2, bestDash: 14, bot: { won: 3, lost: 0, drawn: 2 } }) },
    );
    expect(merged.stats.reviews).toBe(5);
    expect(merged.stats.bestDash).toBe(14);
    expect(merged.stats.bot).toEqual({ won: 3, lost: 4, drawn: 2 });
  });

  it("keeps each bot's score separately, from older accounts too", () => {
    const merged = mergeData(
      data({ stats: stats({ bots: { ava: { won: 2, lost: 0, drawn: 0 }, max: { won: 0, lost: 1, drawn: 0 } } }) }),
      { stats: { ...stats({ bots: { ava: { won: 1, lost: 3, drawn: 1 } } }) } },
    );
    expect(merged.stats.bots).toEqual({ ava: { won: 2, lost: 3, drawn: 1 }, max: { won: 0, lost: 1, drawn: 0 } });
    const old = { ...stats() } as Partial<Stats>;
    delete old.bots;
    expect(mergeData(data({ stats: stats({ bots: { ava: { won: 1, lost: 0, drawn: 0 } } }) }), { stats: old as Stats }).stats.bots).toEqual({
      ava: { won: 1, lost: 0, drawn: 0 },
    });
  });

  it("takes rating and streak from the side that has played more puzzles", () => {
    const merged = mergeData(data({ stats: stats({ puzzleRating: 1100, puzzlesSolved: 2, streak: 2 }) }), {
      stats: stats({ puzzleRating: 1450, puzzlesSolved: 30, puzzlesFailed: 10, streak: 6 }),
    });
    expect(merged.stats.puzzleRating).toBe(1450);
    expect(merged.stats.streak).toBe(6);
  });

  it("joins saved mistakes without duplicates, newest first, keeping 'solved'", () => {
    const merged = mergeData(data({ mistakes: [mistake("a", 1), mistake("b", 3)] }), { mistakes: [mistake("a", 1, true), mistake("c", 2)] });
    expect(merged.mistakes.map((m) => m.id)).toEqual(["b", "c", "a"]);
    expect(merged.mistakes.find((m) => m.id === "a")?.solved).toBe(true);
  });

  it("fills profile gaps from the account and stays onboarded", () => {
    const merged = mergeData(data({ profile: { onboarded: false, lichess: "here" } }), { profile: { onboarded: true, chesscom: "there" } });
    expect(merged.profile).toEqual({ onboarded: true, lichess: "here", chesscom: "there" });
  });

  it("copes with an empty row from a fresh reset", () => {
    const merged = mergeData(data({ stats: stats({ reviews: 4 }) }), { profile: {} as never, stats: {} as never, mistakes: [] });
    expect(merged.stats.reviews).toBe(4);
    expect(merged.stats.bot).toEqual({ won: 0, lost: 0, drawn: 0 });
  });
});

describe("avatar sync", () => {
  it("brings the avatar picked on another device", () => {
    const merged = mergeData(data(), { profile: { onboarded: true, avatar: "w-knight" } });
    expect(merged.profile.avatar).toBe("w-knight");
  });

  it("keeps this device's avatar when the account has none yet", () => {
    const merged = mergeData(data({ profile: { onboarded: true, avatar: "board-wood" } }), { profile: { onboarded: true } });
    expect(merged.profile.avatar).toBe("board-wood");
  });

  it("survives the trip through the database as JSON", () => {
    const sent = JSON.parse(JSON.stringify(data({ profile: { onboarded: true, avatar: "player-teal" } }).profile));
    expect(mergeData(data(), { profile: sent }).profile.avatar).toBe("player-teal");
  });
});

describe("syncing with a base (what both sides last agreed on)", () => {
  const base = data({ stats: stats({ reviews: 10, puzzlesSolved: 5 }), mistakes: [mistake("a", 1)], insights: [insight("g1", 1)] });

  it("adds up progress made on two devices at once instead of keeping the bigger number", () => {
    const phone = data({ ...base, stats: stats({ reviews: 13, puzzlesSolved: 5 }) });
    const laptop = { ...base, stats: stats({ reviews: 15, puzzlesSolved: 7 }) };
    const merged = mergeData(phone, laptop, base);
    expect(merged.stats.reviews).toBe(18);
    expect(merged.stats.puzzlesSolved).toBe(7);
  });

  it("carries a reset on one device to the account instead of bringing old data back", () => {
    const wiped = data({ profile: { onboarded: false } });
    const merged = mergeData(wiped, { ...base, profile: { onboarded: true, chesscom: "me" } }, { ...base, profile: { onboarded: true, chesscom: "me" } });
    expect(merged.stats.reviews).toBe(0);
    expect(merged.mistakes).toEqual([]);
    expect(merged.insights).toEqual([]);
    expect(merged.profile).toEqual({ onboarded: false });
  });

  it("keeps new games from the other device while honouring deletions", () => {
    const merged = mergeData(data({ ...base, insights: [] }), { ...base, insights: [insight("g1", 1), insight("g2", 2)] }, base);
    expect(merged.insights.map((g) => g.id)).toEqual(["g2"]);
  });

  it("unlinking an account on one device sticks", () => {
    const b = data({ profile: { onboarded: true, chesscom: "me" } });
    const merged = mergeData(data({ profile: { onboarded: true } }), b, b);
    expect(merged.profile.chesscom).toBeUndefined();
  });

  it("joins weakness history and training from a device that never synced, without doubling", () => {
    const merged = mergeData(
      data({ insights: [insight("g1", 1)], training: { themes: { fork: { tried: 4, missed: 1 } }, bestShuffle: 3, bestSmartDash: 0 } }),
      data({ insights: [insight("g2", 2)], training: { themes: { fork: { tried: 4, missed: 1 } }, bestShuffle: 5, bestSmartDash: 2 } }),
    );
    expect(merged.insights.map((g) => g.id)).toEqual(["g2", "g1"]);
    expect(merged.training).toEqual({ themes: { fork: { tried: 4, missed: 1 } }, bestShuffle: 5, bestSmartDash: 2 });
  });

  it("doesn't treat history as deleted when the account table has no history column yet", () => {
    const merged = mergeData(data({ insights: [insight("g1", 1)] }), { stats: stats() }, base);
    expect(merged.insights.map((g) => g.id)).toEqual(["g1"]);
  });
});

describe("resetAllProgress", () => {
  it("clears every progress store and loose key, but keeps settings", () => {
    const mem = new Map<string, string>([
      ["kibitz-theme", "light"],
      ["kibitz-import", "{}"],
    ]);
    vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => mem.set(k, v),
      removeItem: (k: string) => mem.delete(k),
    });
    vi.stubGlobal("sessionStorage", { removeItem() {} });
    statsStore.set((s) => ({ ...s, reviews: 9 }));
    mistakesStore.set(() => [mistake("a", 1)]);
    insightsStore.set(() => [insight("g1", 1)]);
    trainingStore.set((t) => ({ ...t, bestShuffle: 7 }));
    profileStore.set(() => ({ onboarded: true, chesscom: "me" }));

    resetAllProgress();
    expect(statsStore.get().reviews).toBe(0);
    expect(mistakesStore.get()).toEqual([]);
    expect(insightsStore.get()).toEqual([]);
    expect(trainingStore.get().bestShuffle).toBe(0);
    expect(profileStore.get()).toEqual({ onboarded: false });
    expect(mem.has("kibitz-import")).toBe(false);
    expect(mem.get("kibitz-theme")).toBe("light");
    vi.unstubAllGlobals();
  });
});
