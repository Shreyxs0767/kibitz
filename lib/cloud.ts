"use client";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { insightTime, isComplete, type GameInsight } from "@/lib/analysis/weakness";
import {
  insightsStore,
  mistakesStore,
  NO_SCORE,
  profileStore,
  resetAllProgress,
  statsStore,
  trainingStore,
  type Profile,
  type SavedMistake,
  type Score,
  type Stats,
  type Training,
} from "@/lib/profile";

/**
 * Optional sign-in with Supabase. When signed in, these follow you to every device:
 * profile and linked accounts, stats and puzzle rating, saved mistakes, the weakness
 * and skill history (one summary per reviewed game, no game moves) and puzzle training.
 * Bot games (their full moves) and settings (theme, sound, voice) stay on each device.
 * Without keys in the environment, all of this switches off and Kibitz stays on-device.
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const TABLE = "kibitz_data";
/** The last data this device and the account agreed on, for telling new progress from old. */
const BASE_KEY = "kibitz-sync-base";

export const cloudEnabled = !!(SUPABASE_URL && SUPABASE_KEY);

export interface CloudData {
  profile: Profile;
  stats: Stats;
  mistakes: SavedMistake[];
  insights: GameInsight[];
  training: Training;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Three-way pick: whichever side changed since the last sync wins; if both did, `tie`. Without a base, `tie`. */
function pick<V>(l: V, r: V, b: V | undefined, tie: V): V {
  if (b === undefined) return tie;
  if (same(l, b)) return r;
  if (same(r, b)) return l;
  return tie;
}

/** A counter: progress earned on both devices since the last sync adds up, and a reset on either carries over. */
const count = (l = 0, r = 0, b?: number) => (b === undefined ? Math.max(l, r) : Math.max(0, l + r - b));

const score = (l: Score = NO_SCORE, r: Score = NO_SCORE, b?: Score): Score => ({
  won: count(l.won, r.won, b && (b.won ?? 0)),
  lost: count(l.lost, r.lost, b && (b.lost ?? 0)),
  drawn: count(l.drawn, r.drawn, b && (b.drawn ?? 0)),
});

/** Joins two lists by id. Something in the base that one side no longer has was deleted there, so it stays gone. */
function byId<T extends { id: string }>(l: T[], r: T[] | undefined, b: T[] | undefined, both: (a: T, b: T) => T): T[] {
  const base = new Set(b?.map((x) => x.id));
  const mine = new Set(l.map((x) => x.id));
  // Only trust a missing item as deleted when the account actually sent the list
  const theirs = r ? new Set(r.map((x) => x.id)) : null;
  const out = new Map<string, T>();
  for (const x of [...(r ?? []), ...l]) {
    if (base.has(x.id) && (!mine.has(x.id) || (theirs && !theirs.has(x.id)))) continue;
    const seen = out.get(x.id);
    out.set(x.id, seen ? both(seen, x) : x);
  }
  return [...out.values()];
}

/**
 * Combines this device's data with the account's, given what they last agreed on (`base`).
 * Counts add up, so playing on two devices at once loses nothing; deletions and resets
 * carry over. Without a base (the first sync on this device) nothing is lost or doubled.
 */
export function mergeData(local: CloudData, remote: Partial<CloudData> | null, base?: Partial<CloudData>): CloudData {
  if (!remote) return local;
  const l = local.stats;
  const r: Stats = { ...l, ...remote.stats, bot: { ...l.bot, ...remote.stats?.bot }, bots: remote.stats?.bots ?? {} };
  const b = base?.stats && { ...l, ...base.stats, bot: { ...NO_SCORE, ...base.stats.bot }, bots: base.stats.bots ?? {} };
  const played = (s: Stats) => s.puzzlesSolved + s.puzzlesFailed;
  // Rating and streak belong together: take both from the side that changed, else the one that played more puzzles
  const [puzzleRating, streak] = pick(
    [l.puzzleRating, l.streak],
    [r.puzzleRating, r.streak],
    b && [b.puzzleRating, b.streak],
    played(l) > played(r) ? [l.puzzleRating, l.streak] : [r.puzzleRating, r.streak],
  );

  const rp: Partial<Profile> = remote.profile ?? {};
  const profile = Object.fromEntries(
    [...new Set([...Object.keys(local.profile), ...Object.keys(rp)])].map((k) => {
      const key = k as keyof Profile;
      // shortcut: when both devices changed the same field, the account's value wins
      return [k, pick(local.profile[key], rp[key], base?.profile?.[key], rp[key] ?? local.profile[key])];
    }),
  ) as unknown as Profile;
  const on = [!!local.profile.onboarded, !!rp.onboarded] as const;
  profile.onboarded = pick(on[0], on[1], base?.profile && !!base.profile.onboarded, on[0] || on[1]);
  for (const k of Object.keys(profile) as (keyof Profile)[]) if (profile[k] === undefined) delete profile[k];

  const lt = local.training;
  const rt: Training = { themes: {}, bestShuffle: 0, bestSmartDash: 0, ...remote.training };
  const bt = base?.training;

  return {
    profile,
    stats: {
      reviews: count(l.reviews, r.reviews, b?.reviews),
      puzzleRating,
      puzzlesSolved: count(l.puzzlesSolved, r.puzzlesSolved, b?.puzzlesSolved),
      puzzlesFailed: count(l.puzzlesFailed, r.puzzlesFailed, b?.puzzlesFailed),
      streak,
      bestDash: pick(l.bestDash, r.bestDash, b?.bestDash, Math.max(l.bestDash, r.bestDash)),
      bot: score(l.bot, r.bot, b?.bot),
      bots: Object.fromEntries(
        [...new Set([...Object.keys(l.bots), ...Object.keys(r.bots)])].map((id) => [id, score(l.bots[id], r.bots[id], b && (b.bots[id] ?? NO_SCORE))]),
      ),
    },
    mistakes: byId(local.mistakes, remote.mistakes, base?.mistakes, (a, x) => ({ ...x, solved: !!(a.solved || x.solved) }))
      .sort((a, x) => x.date - a.date)
      .slice(0, 300),
    insights: byId(local.insights, remote.insights, base?.insights, (a, x) =>
      // Prefer the record with everything the skill profile needs, then the newer review
      isComplete(x) !== isComplete(a) ? (isComplete(x) ? x : a) : x.date >= a.date ? x : a,
    )
      .sort((a, x) => insightTime(x) - insightTime(a))
      .slice(0, 100),
    training: {
      themes: Object.fromEntries(
        [...new Set([...Object.keys(lt.themes), ...Object.keys(rt.themes)])].map((t) => {
          const [a, x, o] = [lt.themes[t], rt.themes[t], bt?.themes?.[t]];
          return [t, { tried: count(a?.tried, x?.tried, bt && (o?.tried ?? 0)), missed: count(a?.missed, x?.missed, bt && (o?.missed ?? 0)) }];
        }),
      ),
      bestShuffle: pick(lt.bestShuffle, rt.bestShuffle, bt?.bestShuffle, Math.max(lt.bestShuffle, rt.bestShuffle)),
      bestSmartDash: pick(lt.bestSmartDash, rt.bestSmartDash, bt?.bestSmartDash, Math.max(lt.bestSmartDash, rt.bestSmartDash)),
    },
  };
}

let client: SupabaseClient | null = null;
// Implicit flow: the sign-in link lands back on the page with the session in the URL, no server route needed
const supabase = () => (client ??= createClient(SUPABASE_URL!, SUPABASE_KEY!, { auth: { flowType: "implicit" } }));

export type SyncStatus = "off" | "syncing" | "synced" | "error";
export interface CloudState {
  /** False until we know whether someone is signed in. */
  ready: boolean;
  user: User | null;
  status: SyncStatus;
  syncedAt: number | null;
}

const SERVER_STATE: CloudState = { ready: false, user: null, status: "off", syncedAt: null };
let state: CloudState = { ...SERVER_STATE, ready: !cloudEnabled };
const listeners = new Set<() => void>();
const setState = (patch: Partial<CloudState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};

export const useCloud = () => useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);

const SYNCED = [profileStore, statsStore, mistakesStore, insightsStore, trainingStore];
const localData = (): CloudData => ({
  profile: profileStore.get(),
  stats: statsStore.get(),
  mistakes: mistakesStore.get(),
  insights: insightsStore.get(),
  training: trainingStore.get(),
});

function readBase(userId: string): Partial<CloudData> | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(BASE_KEY) ?? "null");
    return saved?.userId === userId ? saved.data : undefined;
  } catch {
    return undefined;
  }
}
function writeBase(userId: string, data: CloudData) {
  try {
    localStorage.setItem(BASE_KEY, JSON.stringify({ userId, data }));
  } catch {}
}

// False while the account table is missing the insights and training columns (see supabase/schema.sql)
let extras = true;
let applying = false;
let started = false;
let stopUploads: (() => void) | null = null;
let queue: Promise<void> = Promise.resolve();

/** Call once when the app loads: restores the session and keeps data in sync. */
export function startCloudSync() {
  if (!cloudEnabled || started) return;
  started = true;
  supabase().auth.onAuthStateChange((_event, session) => {
    const user = session?.user ?? null;
    const changed = user?.id !== state.user?.id;
    setState({ ready: true, user });
    if (!changed) return;
    // Supabase calls made inside this callback can deadlock, so run them after it returns
    setTimeout(() => (user ? void start(user) : stop()), 0);
  });
}

async function start(user: User) {
  stop();
  await sync(user.id);
  // From now on, sync a moment after anything changes
  let timer: number | undefined;
  const later = () => {
    if (applying) return; // our own merge landing, not a new change
    clearTimeout(timer);
    timer = window.setTimeout(() => void sync(user.id), 1500);
  };
  const unsubscribe = SYNCED.map((s) => s.subscribe(later));
  stopUploads = () => {
    clearTimeout(timer);
    unsubscribe.forEach((u) => u());
  };
}

/** Reads the account, merges it with this device, and writes the result to both. One at a time. */
function sync(userId: string): Promise<void> {
  return (queue = queue.then(() => syncNow(userId)).catch(() => setState({ status: "error" })));
}

async function syncNow(userId: string) {
  if (state.user?.id !== userId) return;
  setState({ status: "syncing" });
  const read = (cols: string) => supabase().from(TABLE).select(cols).eq("user_id", userId).maybeSingle();
  let res = await read(extras ? "profile,stats,mistakes,insights,training" : "profile,stats,mistakes");
  // Postgres "undefined column": the table predates insights and training, so sync the rest
  if (res.error?.code === "42703" && extras) {
    extras = false;
    res = await read("profile,stats,mistakes");
  }
  if (state.user?.id !== userId) return;
  if (res.error) return setState({ status: "error" });

  const local = localData();
  const remote = res.data as Partial<CloudData> | null;
  const merged = mergeData(local, remote, readBase(userId));
  applying = true;
  try {
    if (!same(local.profile, merged.profile)) profileStore.set(() => merged.profile);
    if (!same(local.stats, merged.stats)) statsStore.set(() => merged.stats);
    if (!same(local.mistakes, merged.mistakes)) mistakesStore.set(() => merged.mistakes);
    if (!same(local.insights, merged.insights)) insightsStore.set(() => merged.insights);
    if (!same(local.training, merged.training)) trainingStore.set(() => merged.training);
  } finally {
    applying = false;
  }

  const row = extras ? merged : { profile: merged.profile, stats: merged.stats, mistakes: merged.mistakes };
  const { error } = await supabase()
    .from(TABLE)
    .upsert({ user_id: userId, ...row, updated_at: new Date().toISOString() });
  if (error) return setState({ status: "error" });
  writeBase(userId, merged);
  setState({ status: "synced", syncedAt: Date.now() });
}

function stop() {
  stopUploads?.();
  stopUploads = null;
  setState({ status: "off", syncedAt: null });
}

/** Whether this copy syncs weakness history and training (false until the database has their columns). */
export const syncsHistory = () => extras;

/**
 * "Delete everything": clears all progress on this device. Signed in, the next sync
 * carries the deletion to your account too, so it doesn't come back from another device.
 * Signed out, only this device is cleared and signing in again brings your account's data back.
 */
export function deleteAllProgress() {
  if (!state.user) {
    try {
      localStorage.removeItem(BASE_KEY);
    } catch {}
  }
  resetAllProgress();
}

/** Emails a sign-in link (and a 6-digit code, if the email template includes it). */
export async function sendSignInEmail(email: string) {
  const { error } = await supabase().auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/profile` } });
  if (error?.code === "over_email_send_rate_limit" || error?.status === 429)
    throw new Error("Too many sign-in emails were sent recently. Wait a while and try again; your progress is safe on this device.");
  if (error) throw error;
}

export async function verifyCode(email: string, token: string) {
  const { error } = await supabase().auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
}

/** Signs out. Your data stays on this device. */
export async function signOut() {
  await supabase().auth.signOut();
}
