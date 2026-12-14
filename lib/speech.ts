/**
 * Kibby's voice. Uses Kokoro, an open natural-sounding voice model that runs in
 * the browser (downloaded once, 90–300 MB depending on the device, then cached). Until it's ready, or if
 * the device can't run it, Kibby stays quiet rather than using a robotic voice;
 * the browser's built-in speech is only a last resort after a failure.
 */
import { useSyncExternalStore } from "react";
import { audio, output } from "./sound";

// The most human-sounding Kokoro voices first (Heart and Bella are its top-rated)
/** `coach` picks which coach face goes with the voice (see components/review/Coach). */
export const VOICES = [
  { id: "af_heart", name: "Heart", blurb: "Warm and friendly", coach: "female" },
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

// Phones and tablets get the light (~90 MB) model, never the 300 MB one that crashed iPhones.
// Safety net: if a phone's page ever dies while the model is working (no "pagehide" fired),
// that phone switches to the built-in voice for good, so it can crash at most once.
const touchDevice = () => typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const BUSY_KEY = "kibitz-voice-busy";
const CRASHED_KEY = "kibitz-voice-crashed";
const store = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
};
let crashed = false;
if (typeof window !== "undefined") {
  try {
    if (localStorage.getItem(BUSY_KEY) && touchDevice()) localStorage.setItem(CRASHED_KEY, "1");
    crashed = localStorage.getItem(CRASHED_KEY) === "1";
  } catch {}
  store(BUSY_KEY, null);
  addEventListener("pagehide", () => store(BUSY_KEY, null));
}
/** The natural voice can't (or mustn't) run here, so use the browser's own. */
const basicOnly = () => failed || crashed || typeof Worker === "undefined";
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
    else if (m.type === "idle") store(BUSY_KEY, null);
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
    store(BUSY_KEY, null); // a reported failure, not a crash
    pending.forEach((p) => p.reject(new Error("voice worker failed")));
    pending.clear();
  };
  return worker;
}

function synth(text: string): Promise<{ samples: Float32Array; rate: number }> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    if (touchDevice()) store(BUSY_KEY, "1");
    getWorker().postMessage({ id, text, voice: voiceName(), light: touchDevice() });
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
    // The model's loudness varies between sentences: even them out at a relaxed level, not a shout
    let peak = 0;
    for (const v of samples) peak = Math.max(peak, Math.abs(v));
    if (peak > 0.01) for (let i = 0; i < samples.length; i++) samples[i] *= 0.7 / peak;
    const buffer = ctx.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    // Short fades so sentences don't start or stop with a click
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + 0.02);
    gain.gain.setValueAtTime(1, t + buffer.duration - 0.04);
    gain.gain.linearRampToValueAtTime(0, t + buffer.duration);
    src.connect(gain).connect(output());
    source = src;
    set({ talking: true });
    src.start(t);
    await new Promise((r) => (src.onended = r));
    if (mine !== generation) return;
    // A small breath between sentences, like a person
    await new Promise((r) => setTimeout(r, 140));
    if (mine !== generation) return;
  }
  set({ talking: false });
}

// --- Built-in browser speech: only used if the natural voice fails ---

// The most human built-in voices, best first. Phones also ship joke voices (Albert,
// Zarvox, Bad News…), so never just take the first English one.
const FEMALE = ["Ava", "Samantha", "Zoe", "Allison", "Susan", "Nicky", "Serena", "Kate", "Martha", "Karen", "Moira", "Tessa",
  "Google US English", "Google UK English Female", "Microsoft Aria", "Microsoft Jenny", "Microsoft Sonia", "Microsoft Zira"];
const MALE = ["Evan", "Nathan", "Tom", "Daniel", "Aaron", "Arthur", "Alex", "Oliver",
  "Google UK English Male", "Microsoft Guy", "Microsoft Ryan", "Microsoft David"];

/** Picks the built-in voice that sounds most like a person, matching Kibby's chosen voice (a woman unless Michael). */
export function pickVoice(voices: SpeechSynthesisVoice[], male: boolean): SpeechSynthesisVoice | null {
  const names = male ? MALE : FEMALE;
  const score = (v: SpeechSynthesisVoice) => {
    const i = names.findIndex((n) => v.name.startsWith(n));
    if (i < 0 || !v.lang.startsWith("en")) return Infinity;
    // Downloaded high-quality versions ("Ava (Premium)") beat the standard ones
    return i - (/premium/i.test(v.name) ? 200 : /enhanced|natural|neural|online/i.test(v.name) ? 100 : 0);
  };
  let best: SpeechSynthesisVoice | null = null;
  for (const v of voices) if (score(v) < (best ? score(best) : Infinity)) best = v;
  return best;
}

function speakBasic(text: string) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  const male = VOICES.find((v) => v.id === voiceName())?.coach === "male";
  u.voice = pickVoice(speechSynthesis.getVoices(), male);
  if (u.voice) u.lang = u.voice.lang;
  u.rate = 1;
  u.onstart = () => set({ talking: true });
  u.onend = u.onerror = () => set({ talking: false });
  speechSynthesis.speak(u);
}

/** Loads the voice model in the background so the first comment isn't delayed. */
export function warmVoice() {
  if (!voiceOn() || basicOnly() || worker) return;
  synth("Ready.").catch(() => {});
}

/** Says `text`, cutting off whatever Kibby was saying before. */
export function speak(text: string) {
  if (!supported() || !voiceOn() || !text) return;
  stopSpeaking();
  const mine = generation;
  const words = spoken(text);
  // Sentence by sentence, so the first one starts playing while the rest are still being made.
  // Long sentences are split at a comma too, so the first sound comes sooner.
  const sentences = (words.match(/[^.!?]+[.!?]*/g) ?? [words])
    .flatMap((s) => (s.split(" ").length > 16 ? s.split(/(?<=,)\s+/) : [s]))
    .map((s) => s.trim())
    .filter(Boolean);
  if (basicOnly()) return speakBasic(words);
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
// Calm and brief: a real coach reacts quietly most of the time
const REACTIONS: Record<string, string[]> = {
  brilliant: ["That's beautiful.", "Lovely move.", "Really well found."],
  great: ["Nice find.", "Good one.", "I like that."],
  best: ["", "Spot on.", "", "Good."],
  excellent: ["", "Nice.", ""],
  good: ["", "", ""],
  inaccuracy: ["Hmm.", "Not quite.", ""],
  mistake: ["Ah, careful here.", "Hmm, that one hurts.", "Let's look at this."],
  miss: ["So close.", "There was something here."],
  blunder: ["Ah, that's a tough one.", "Let's slow down here.", "This one matters."],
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
