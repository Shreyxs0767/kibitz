"use client";

import { useSyncExternalStore } from "react";
import { insightTime, type GameInsight } from "./analysis/weakness";
import type { Color, Label } from "@/lib/analysis/types";
import type { GameSummary } from "@/lib/import/types";
import { HANDOFF_KEY } from "./handoff";

/**
 * Everything Kibitz remembers about you, kept in this browser (localStorage).
 * If you sign in, lib/cloud.ts copies it to your account too.
 */

export interface Profile {
  onboarded: boolean;
  /** "online" = plays on Chess.com/Lichess; otherwise their self-rated level. */
  experience?: "online" | "new" | "casual" | "club";
  chesscom?: string;
  lichess?: string;
  displayName?: string;
  /** Profile picture as a small JPEG data URL (see setPhoto). */
  photo?: string;
  /** Picked avatar id from AVATARS (components/profile/AvatarPicker); a photo wins over it. */
  avatar?: string;
}

export interface SavedMistake {
  id: string;
  /** Position before the mistake, with the user to move. */
  fen: string;
  /** Engine's best move (UCI) and what was played (SAN). */
  best: string;
  played: string;
  label: Label;
  side: Color;
  game: string;
  date: number;
  solved?: boolean;
}

export interface Stats {
  reviews: number;
  puzzleRating: number;
  puzzlesSolved: number;
  puzzlesFailed: number;
  streak: number;
  bestDash: number;
  /** All bot games together. */
  bot: Score;
  /** The same, per bot id. */
  bots: Record<string, Score>;
}

export interface Score {
  won: number;
  lost: number;
  drawn: number;
}

/** A finished game against a Kibitz bot, kept so it can be reviewed later. */
export interface BotGame extends GameSummary {
  botId: string;
  side: Color;
}

const DEFAULT_STATS: Stats = {
  reviews: 0,
  puzzleRating: 1200,
  puzzlesSolved: 0,
  puzzlesFailed: 0,
  streak: 0,
  bestDash: 0,
  bot: { won: 0, lost: 0, drawn: 0 },
  bots: {},
};

/** Every store below, so a reset can't miss one added later. */
const stores: { clear: () => void }[] = [];

function createStore<T extends object>(key: string, fallback: T) {
  const listeners = new Set<() => void>();
  let raw: string | null = null;
  let cached: T = fallback;

  // Returns the same object until the stored text changes (useSyncExternalStore needs that)
  const get = (): T => {
    if (typeof window === "undefined") return fallback;
    let next: string | null = null;
    try {
      next = localStorage.getItem(key);
    } catch {}
    if (next !== raw) {
      raw = next;
      try {
        const parsed = next ? JSON.parse(next) : null;
        cached = !parsed ? fallback : Array.isArray(fallback) ? parsed : { ...fallback, ...parsed };
      } catch {
        cached = fallback;
      }
    }
    return cached;
  };

  const set = (update: (prev: T) => T) => {
    try {
      localStorage.setItem(key, JSON.stringify(update(get())));
    } catch {}
    listeners.forEach((l) => l());
  };

  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    // Changes made in other tabs
    const onStorage = (e: StorageEvent) => e.key === key && cb();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(cb);
      window.removeEventListener("storage", onStorage);
    };
  };

  const use = () => useSyncExternalStore(subscribe, get, () => fallback);
  const clear = () => set(() => fallback);
  stores.push({ clear });
  return { get, set, use, subscribe };
}

export const profileStore = createStore<Profile>("kibitz-profile", { onboarded: false });
export const statsStore = createStore<Stats>("kibitz-stats", DEFAULT_STATS);
export const mistakesStore = createStore<SavedMistake[]>("kibitz-mistakes", []);
export const botGamesStore = createStore<BotGame[]>("kibitz-bot-games", []);

/** How you do on each puzzle theme, plus Smart Shuffle and Smart Dash bests. This device only (not synced). */
export interface Training {
  themes: Record<string, { tried: number; missed: number }>;
  bestShuffle: number;
  bestSmartDash: number;
}
export const trainingStore = createStore<Training>("kibitz-training", { themes: {}, bestShuffle: 0, bestSmartDash: 0 });
export const useTraining = trainingStore.use;

export const useProfile = profileStore.use;
export const useStats = statsStore.use;
export const useMistakes = mistakesStore.use;
export const useBotGames = botGamesStore.use;

/** One summary per reviewed game (your side only), for the weakness dashboard. Newest first, 100 kept. */
export const insightsStore = createStore<GameInsight[]>("kibitz-insights", []);
export const useInsights = insightsStore.use;
export function recordInsight(insight: GameInsight) {
  // Newest game played first, so "Last 10" means your last 10 games even when older ones are analysed later
  insightsStore.set((prev) =>
    [insight, ...prev.filter((g) => g.id !== insight.id)].sort((a, b) => insightTime(b) - insightTime(a)).slice(0, 100),
  );
}

export const NO_SCORE: Score = { won: 0, lost: 0, drawn: 0 };

/**
 * Saves a finished bot game and adds it to the total and to that bot's score.
 * shortcut: keeps the newest 500 games in localStorage (about 1 KB each); move to IndexedDB if people want more.
 */
export function recordBotGame(game: BotGame, outcome: keyof Score) {
  botGamesStore.set((prev) => [game, ...prev.filter((g) => g.id !== game.id)].slice(0, 500));
  statsStore.set((s) => {
    const mine = s.bots[game.botId] ?? NO_SCORE;
    return {
      ...s,
      bot: { ...s.bot, [outcome]: s.bot[outcome] + 1 },
      bots: { ...s.bots, [game.botId]: { ...mine, [outcome]: mine[outcome] + 1 } },
    };
  });
}

/** Keeps the newest 300 mistakes; the same position is only saved once. */
export function saveMistakes(items: SavedMistake[]) {
  mistakesStore.set((prev) => {
    const seen = new Set(prev.map((m) => m.fen));
    const fresh = items.filter((m) => !seen.has(m.fen));
    return [...fresh, ...prev].slice(0, 300);
  });
}

/** Crops a picture to a centred square, shrinks it to 160 px and saves it as the profile photo. */
export async function setPhoto(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("That file isn't a picture. Try a JPG or PNG.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That picture is over 15 MB. Try a smaller one.");
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 160;
  canvas.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160);
  img.close();
  const photo = canvas.toDataURL("image/jpeg", 0.85);
  profileStore.set((p) => ({ ...p, photo }));
}

/** Elo-style change to the puzzle rating after one puzzle. */
export function newPuzzleRating(mine: number, puzzle: number, solved: boolean, played: number) {
  const expected = 1 / (1 + 10 ** ((puzzle - mine) / 400));
  const k = played < 20 ? 40 : 20;
  return Math.max(100, Math.round(mine + k * ((solved ? 1 : 0) - expected)));
}

export function ratePuzzle(puzzleRating: number, solved: boolean) {
  statsStore.set((s) => ({
    ...s,
    puzzleRating: newPuzzleRating(s.puzzleRating, puzzleRating, solved, s.puzzlesSolved + s.puzzlesFailed),
    puzzlesSolved: s.puzzlesSolved + (solved ? 1 : 0),
    puzzlesFailed: s.puzzlesFailed + (solved ? 0 : 1),
    streak: solved ? s.streak + 1 : 0,
  }));
}

/** Saved in plain localStorage outside the stores: usernames typed on Review and an unfinished pasted PGN. */
const LOOSE_KEYS = ["kibitz-import", "kibitz-pgn-draft"];

/**
 * Deletes all your progress on this device: profile, stats, mistakes, bot games,
 * weakness history and training. Settings (theme, sound, voice) stay.
 */
export function resetAllProgress() {
  stores.forEach((s) => s.clear());
  try {
    LOOSE_KEYS.forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem(HANDOFF_KEY);
  } catch {}
}
