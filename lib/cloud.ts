"use client";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { mistakesStore, NO_SCORE, profileStore, statsStore, type Profile, type SavedMistake, type Score, type Stats } from "@/lib/profile";

/**
 * Optional sign-in with Supabase. When signed in, your profile, stats and saved
 * mistakes are copied to your account and merged on every device you use.
 * Without keys in the environment, all of this switches off and Kibitz stays on-device.
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const TABLE = "kibitz_data";

export const cloudEnabled = !!(SUPABASE_URL && SUPABASE_KEY);

export interface CloudData {
  profile: Profile;
  stats: Stats;
  mistakes: SavedMistake[];
}

/** Combines this device's data with the account's. Nothing earned on either side is lost. */
export function mergeData(local: CloudData, remote: Partial<CloudData> | null): CloudData {
  if (!remote) return local;
  const l = local.stats;
  const r: Stats = { ...l, ...remote.stats, bot: { ...l.bot, ...remote.stats?.bot }, bots: remote.stats?.bots ?? {} };
  const played = (s: Stats) => s.puzzlesSolved + s.puzzlesFailed;
  // Rating and streak belong together, so take both from whichever side has played more puzzles
  const lead = played(l) > played(r) ? l : r;

  const byId = new Map<string, SavedMistake>();
  for (const m of [...(remote.mistakes ?? []), ...local.mistakes]) {
    const seen = byId.get(m.id);
    byId.set(m.id, seen ? { ...m, solved: !!(seen.solved || m.solved) } : m);
  }

  return {
    // shortcut: the account wins on profile fields, so unlinking on one device can come back from another; add per-field timestamps if that matters
    profile: { ...local.profile, ...remote.profile, onboarded: !!(local.profile.onboarded || remote.profile?.onboarded) },
    stats: {
      reviews: Math.max(l.reviews, r.reviews),
      puzzleRating: lead.puzzleRating,
      puzzlesSolved: Math.max(l.puzzlesSolved, r.puzzlesSolved),
      puzzlesFailed: Math.max(l.puzzlesFailed, r.puzzlesFailed),
      streak: lead.streak,
      bestDash: Math.max(l.bestDash, r.bestDash),
      bot: maxScore(l.bot, r.bot),
      bots: Object.fromEntries(
        [...new Set([...Object.keys(l.bots), ...Object.keys(r.bots)])].map((id) => [id, maxScore(l.bots[id], r.bots[id])]),
      ),
    },
    mistakes: [...byId.values()].sort((a, b) => b.date - a.date).slice(0, 300),
  };
}

const maxScore = (a: Score = NO_SCORE, b: Score = NO_SCORE): Score => ({
  won: Math.max(a.won, b.won),
  lost: Math.max(a.lost, b.lost),
  drawn: Math.max(a.drawn, b.drawn),
});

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

const localData = (): CloudData => ({ profile: profileStore.get(), stats: statsStore.get(), mistakes: mistakesStore.get() });

let started = false;
let stopUploads: (() => void) | null = null;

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
    setTimeout(() => (user ? void download(user) : stop()), 0);
  });
}

async function download(user: User) {
  stop();
  setState({ status: "syncing" });
  const { data, error } = await supabase().from(TABLE).select("profile,stats,mistakes").eq("user_id", user.id).maybeSingle();
  if (state.user?.id !== user.id) return;
  if (error) return setState({ status: "error" });

  const merged = mergeData(localData(), data as Partial<CloudData> | null);
  profileStore.set(() => merged.profile);
  statsStore.set(() => merged.stats);
  mistakesStore.set(() => merged.mistakes);
  await upload(user.id);

  // From now on, upload a moment after anything changes
  let timer: number | undefined;
  const later = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => upload(user.id), 1500);
  };
  const unsubscribe = [profileStore, statsStore, mistakesStore].map((s) => s.subscribe(later));
  stopUploads = () => {
    clearTimeout(timer);
    unsubscribe.forEach((u) => u());
  };
}

async function upload(userId: string) {
  setState({ status: "syncing" });
  const { error } = await supabase()
    .from(TABLE)
    .upsert({ user_id: userId, ...localData(), updated_at: new Date().toISOString() });
  setState(error ? { status: "error" } : { status: "synced", syncedAt: Date.now() });
}

function stop() {
  stopUploads?.();
  stopUploads = null;
  setState({ status: "off", syncedAt: null });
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
