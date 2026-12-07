/**
 * Board settings, kept in this browser: pre-moves against bots, right-click arrows and
 * highlights, the legal-move dots, and always promoting to a queen.
 */
import { useSyncExternalStore } from "react";

export type BoardPrefs = { premoves: boolean; drawing: boolean; legalDots: boolean; autoQueen: boolean };
// Auto-queen starts off, so you always get the piece picker unless you choose otherwise
const DEFAULTS: BoardPrefs = { premoves: true, drawing: true, legalDots: true, autoQueen: false };
const KEY = "kibitz-board";
const listeners = new Set<() => void>();
let cache: BoardPrefs | null = null;

export function boardPrefs(): BoardPrefs {
  if (cache) return cache;
  try {
    cache = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    cache = DEFAULTS;
  }
  return cache!;
}

export function setBoardPref<K extends keyof BoardPrefs>(key: K, value: BoardPrefs[K]) {
  cache = { ...boardPrefs(), [key]: value };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {}
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const useBoardPrefs = () => useSyncExternalStore(subscribe, boardPrefs, () => DEFAULTS);
