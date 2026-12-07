/**
 * Kibby's voice. Uses Kokoro, an open natural-sounding voice model that runs in
 * the browser (downloaded once, ~90 MB, then cached). Until it's ready, or if
 * the device can't run it, Kibby stays quiet rather than using a robotic voice;
 * the browser's built-in speech is only a last resort after a failure.
 */
import { useSyncExternalStore } from "react";
import { audio, output } from "./sound";

// The most human-sounding Kokoro voices first (Heart and Bella are its top-rated)
/** `coach` picks which coach face goes with the voice (see components/review/Coach). */
export const VOICES = [
  { id: "af_heart", name: "Heart", blurb: "Bright and friendly", coach: "female" },
  { id: "af_bella", name: "Bella", blurb: "Upbeat and lively", coach: "female" },
  { id: "am_michael", name: "Michael", blurb: "Warm and calm", coach: "male" },
  { id: "bf_emma", name: "Emma", blurb: "Clear, British", coach: "female" },
] as const;
export type VoiceId = (typeof VOICES)[number]["id"];

const KEY = "kibitz-voice";
const NAME_KEY = "kibitz-voice-name";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// Snapshot for useSyncExternalStore: replaced (never mutated) on every change
let snap = { talking: false, loading: null as number | null };
const set = (patch: Partial<typeof snap>) => {
  snap = { ...snap, ...patch };
  emit();
};

const supported = () => typeof window !== "undefined" && (typeof Worker !== "undefined" || "speechSynthesis" in window);

export function voiceOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setVoiceOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  if (!on) stopSpeaking();
  emit();
}

export function voiceName(): VoiceId {
  try {
    const v = localStorage.getItem(NAME_KEY);
    if (VOICES.some((x) => x.id === v)) return v as VoiceId;
  } catch {}
  return "af_heart";
}

export function setVoiceName(id: VoiceId) {
  try {
    localStorage.setItem(NAME_KEY, id);
  } catch {}
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

// --- Natural voice (Kokoro in a worker) ---

let worker: Worker | null = null;
let failed = false;
let nextId = 1;
let generation = 0;
let source: AudioBufferSourceNode | null = null;
const pending = new Map<number, { resolve: (a: { samples: Float32Array; rate: number }) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./kokoro.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === "progress") set({ loading: Math.min(99, Math.round(m.progress)) });
    else if (m.type === "ready") {
      if (snap.loading !== null) set({ loading: null });
    } else {
      const p = pending.get(m.id);
      pending.delete(m.id);
      if (m.type === "audio") p?.resolve(m);
      else p?.reject(new Error(m.message));
    }
  };
  worker.onerror = () => {
    failed = true;
    pending.forEach((p) => p.reject(new Error("voice worker failed")));
    pending.clear();
  };
  return worker;
}

function synth(text: string): Promise<{ samples: Float32Array; rate: number }> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, text, voice: voiceName() });
  });
}

async function speakNatural(sentences: string[], mine: number) {
  // Shares the effects' context: it was unlocked by a click, so Safari lets it play
  const ctx = audio();
  const jobs = sentences.map(synth);
  jobs.forEach((j) => j.catch(() => {})); // handled in order below
  for (const job of jobs) {
    const { samples, rate } = await job;
    if (mine !== generation) return;
    // The model's loudness varies a lot between sentences: bring each one up to the same clear level
    let peak = 0;
    for (const v of samples) peak = Math.max(peak, Math.abs(v));
    if (peak > 0.01) for (let i = 0; i < samples.length; i++) samples[i] *= 0.95 / peak;
    const buffer = ctx.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    // A hair faster and brighter sounds eager instead of read-aloud
    src.playbackRate.value = 1.03;
    src.connect(output());
    source = src;
    set({ talking: true });
    src.start();
    await new Promise((r) => (src.onended = r));
    if (mine !== generation) return;
  }
  set({ talking: false });
}

// --- Built-in browser speech: only used if the natural voice fails ---

function speakBasic(text: string) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
  u.voice = voices.find((v) => /premium|enhanced|natural/i.test(v.name)) ?? voices.find((v) => v.localService) ?? null;
  u.rate = 0.95;
  u.onstart = () => set({ talking: true });
  u.onend = u.onerror = () => set({ talking: false });
  speechSynthesis.speak(u);
}

/** Loads the voice model in the background so the first comment isn't delayed. */
export function warmVoice() {
  if (!voiceOn() || failed || typeof Worker === "undefined" || worker) return;
  synth("Ready.").catch(() => {});
}

/** Says `text`, cutting off whatever Kibby was saying before. */
export function speak(text: string) {
  if (!supported() || !voiceOn() || !text) return;
  stopSpeaking();
  const mine = generation;
  const words = spoken(text);
  // Sentence by sentence, so the first one starts playing while the rest are still being made
  const sentences = (words.match(/[^.!?]+[.!?]*/g) ?? [words]).map((s) => s.trim()).filter(Boolean);
  if (failed || typeof Worker === "undefined") return speakBasic(words);
  speakNatural(sentences, mine).catch(() => {
    if (mine !== generation) return; // cancelled, not broken
    failed = true;
    set({ loading: null, talking: false });
    speakBasic(words);
  });
}

export function stopSpeaking() {
  generation++;
  worker?.postMessage({ cancelBefore: nextId });
  pending.forEach((p) => p.reject(new Error("cancelled")));
  pending.clear();
  try {
    source?.stop();
  } catch {}
  source = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) speechSynthesis.cancel();
  if (snap.talking) set({ talking: false });
}

/** A short, human reaction before Kibby explains a move. `seed` keeps it stable for the same move. */
const REACTIONS: Record<string, string[]> = {
  brilliant: ["Wow!", "Oh, that's beautiful!", "Now that's a move!"],
  great: ["Ooh, nice!", "Great find!", "Oh, I like that!"],
  best: ["Yes!", "Spot on!", "", "Nice!"],
  excellent: ["Nice!", "", "Good stuff!"],
  good: ["", "Okay!", ""],
  inaccuracy: ["Hmm.", "Close, but…", "Ooh, not quite."],
  mistake: ["Oops!", "Ah, careful!", "Hmm, that hurts."],
  miss: ["Ooh, so close!", "Ah, you missed one!"],
  blunder: ["Oh no!", "Ouch!", "Oof!"],
};
export function reaction(label: string, seed: number): string {
  const list = REACTIONS[label];
  return list ? list[seed % list.length] : "";
}

const PIECES: Record<string, string> = { K: "King", Q: "Queen", R: "Rook", B: "Bishop", N: "Knight" };

/** Turns SAN moves inside a sentence into words a speech engine can say. */
export function spoken(text: string): string {
  return text
    .replace(/\bO-O-O\b/g, "castles queenside")
    .replace(/\bO-O\b/g, "castles kingside")
    .replace(/\b([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(=([QRBN]))?([+#])?/g, (m, piece, file, rank, x, to, _p, promo, check) => {
      const parts = [piece ? PIECES[piece] : file && x ? `${file}-pawn` : ""];
      if (piece && (file || rank)) parts.push(`${file ?? ""}${rank ?? ""}`);
      if (x) parts.push("takes");
      parts.push(to);
      if (promo) parts.push(`promotes to ${PIECES[promo]}`);
      if (check === "+") parts.push("check");
      if (check === "#") parts.push("checkmate");
      return parts.filter(Boolean).join(" ");
    });
}

const SERVER = { talking: false, loading: null };

export function useVoice() {
  const on = useSyncExternalStore(subscribe, voiceOn, () => true);
  const name = useSyncExternalStore(subscribe, voiceName, () => "am_michael" as VoiceId);
  const state = useSyncExternalStore(subscribe, () => snap, () => SERVER);
  const ok = useSyncExternalStore(subscribe, supported, () => false);
  return { on, name, talking: state.talking, loading: state.loading, supported: ok };
}
