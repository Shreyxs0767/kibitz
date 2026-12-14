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
  { id: "am_puck", name: "Puck", blurb: "Bright and friendly", coach: "male" },
  { id: "am_michael", name: "Michael", blurb: "Deep and calm", coach: "male" },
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

// "mix": a woman's voice and a man's voice take turns, one per reviewed game (the default)
export type VoiceChoice = VoiceId | "mix";
const TURN_KEY = "kibitz-voice-turn";

/** What's picked in Profile: one voice, or "mix". */
export function voiceChoice(): VoiceChoice {
  try {
    const v = localStorage.getItem(NAME_KEY);
    if (VOICES.some((x) => x.id === v)) return v as VoiceId;
  } catch {}
  return "mix";
}

// The man in "mix": Puck is lighter and livelier than Michael, who sounded deep and robotic
const MIX_MALE: VoiceId = "am_puck";

/** The voice speaking right now (with "mix", whichever one's turn it is). */
export function voiceName(): VoiceId {
  const choice = voiceChoice();
  if (choice !== "mix") return choice;
  try {
    if (localStorage.getItem(TURN_KEY)?.startsWith("am_")) return MIX_MALE;
  } catch {}
  return "af_heart";
}

export function setVoiceName(id: VoiceChoice) {
  try {
    if (id === "mix") localStorage.removeItem(NAME_KEY);
    else localStorage.setItem(NAME_KEY, id);
  } catch {}
  emit();
}

/** Call once per new review: with "mix", hands Kibby over to the other voice (and face). */
export function nextReviewVoice() {
  if (voiceChoice() !== "mix") return;
  try {
    localStorage.setItem(TURN_KEY, voiceName() === "af_heart" ? MIX_MALE : "af_heart");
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
let sources: AudioBufferSourceNode[] = [];
type Clip = { samples: Float32Array; rate: number };
const pending = new Map<number, { resolve: (c: Clip) => void; reject: (e: Error) => void }>();
// Clips by voice + text, made or being made: the prepared next comment, or one you go back to, plays at once
const clips = new Map<string, { id: number; clip: Promise<Clip> }>();
const MAX_CLIPS = 120;
// What's being said now and what's prepared next; anything else still queued gets dropped
let speaking: string[] = [];
let prepared: string[] = [];
const keyOf = (part: string) => `${voiceName()}|${part}`;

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

function synth(part: string): Promise<Clip> {
  const key = keyOf(part);
  const hit = clips.get(key);
  if (hit) return hit.clip;
  const id = nextId++;
  const clip = new Promise<Clip>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    if (touchDevice()) store(BUSY_KEY, "1");
    getWorker().postMessage({ id, text: part, voice: voiceName(), light: touchDevice() });
  });
  clip.catch(() => clips.get(key)?.id === id && clips.delete(key));
  clips.set(key, { id, clip });
  if (clips.size > MAX_CLIPS) clips.delete(clips.keys().next().value!);
  return clip;
}

/** Drops queued clips nobody needs any more, so the one you asked for isn't stuck behind them. */
function dropUnwanted() {
  const keep = new Set([...speaking, ...prepared]);
  const ids: number[] = [];
  for (const [key, c] of clips) {
    if (keep.has(key) || !pending.has(c.id)) continue;
    ids.push(c.id);
    pending.get(c.id)!.reject(new Error("cancelled"));
    pending.delete(c.id);
    clips.delete(key);
  }
  if (ids.length) worker?.postMessage({ cancel: ids });
}

/**
 * One piece per sentence. Only a long first sentence is cut at its commas, so the first sound is
 * ready quickly; later ones stay whole, since every extra piece costs a phone time to start.
 */
export function parts(words: string): string[] {
  return (words.match(/[^.!?]+[.!?]*/g) ?? [words])
    .flatMap((s, i) => (i === 0 && s.split(" ").length > 8 ? s.split(/(?<=[,;:])\s+/) : [s]))
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Where the speech in a clip starts and ends. The model pads every clip with about a third
 * of a second of silence at both ends, which made long pauses between sentences.
 */
export function speechRange(samples: Float32Array, rate: number): [number, number] {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const quiet = peak * 0.02;
  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) <= quiet) start++;
  let end = samples.length;
  while (end > start && Math.abs(samples[end - 1]) <= quiet) end--;
  // Keep a sliver either side so soft consonants aren't clipped
  return [Math.max(0, start - Math.round(rate * 0.02)), Math.min(samples.length, end + Math.round(rate * 0.06))];
}

function toBuffer(ctx: AudioContext, { samples, rate }: Clip): AudioBuffer {
  const [start, end] = speechRange(samples, rate);
  let peak = 0;
  for (let i = start; i < end; i++) peak = Math.max(peak, Math.abs(samples[i]));
  // The model's loudness varies between clips: even them out at a relaxed level, not a shout
  const gain = peak > 0.01 ? 0.7 / peak : 1;
  const buffer = ctx.createBuffer(1, Math.max(1, end - start), rate);
  const out = buffer.getChannelData(0);
  for (let i = start; i < end; i++) out[i - start] = samples[i] * gain;
  return buffer;
}

async function speakNatural(pieces: string[], mine: number) {
  // Shares the effects' context: it was unlocked by a click, so Safari lets it play
  const ctx = audio();
  const jobs = pieces.map(synth);
  jobs.forEach((j) => j.catch(() => {})); // handled in order below
  let at = 0;
  for (const job of jobs) {
    const buffer = toBuffer(ctx, await job);
    if (mine !== generation) return;
    // Each clip starts the moment the last one ends: no gap
    at = Math.max(at, ctx.currentTime + 0.01);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    // Tiny fades so clips don't start or stop with a click
    const fade = ctx.createGain();
    fade.gain.setValueAtTime(0, at);
    fade.gain.linearRampToValueAtTime(1, at + 0.012);
    fade.gain.setValueAtTime(1, at + buffer.duration - 0.025);
    fade.gain.linearRampToValueAtTime(0, at + buffer.duration);
    src.connect(fade).connect(output());
    src.start(at);
    sources.push(src);
    at += buffer.duration;
    if (!snap.talking) set({ talking: true });
  }
  await new Promise((r) => setTimeout(r, Math.max(0, (at - ctx.currentTime) * 1000)));
  if (mine === generation) set({ talking: false });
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
  u.rate = 1.05;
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
  halt();
  const mine = generation;
  const words = spoken(text);
  if (basicOnly()) return speakBasic(words);
  const pieces = parts(words);
  speaking = pieces.map(keyOf);
  dropUnwanted();
  speakNatural(pieces, mine).catch(() => {
    if (mine !== generation) return; // cancelled, not broken
    failed = true;
    set({ loading: null, talking: false });
    speakBasic(words);
  });
}

/** Makes these lines in the background (say, the next move's comment) so they play instantly later. */
export function prepare(...texts: string[]) {
  if (!supported() || !voiceOn() || basicOnly()) return;
  const pieces = texts.filter(Boolean).flatMap((t) => parts(spoken(t)));
  prepared = pieces.map(keyOf);
  dropUnwanted();
  pieces.forEach((p) => synth(p).catch(() => {}));
}

/** Stops the sound now; clips still being made are kept for later. */
function halt() {
  generation++;
  for (const src of sources) {
    try {
      src.stop();
    } catch {}
  }
  sources = [];
  if (typeof window !== "undefined" && "speechSynthesis" in window) speechSynthesis.cancel();
  if (snap.talking) set({ talking: false });
}

/** Stops talking and drops everything queued (leaving the review, turning the voice off). */
export function stopSpeaking() {
  halt();
  speaking = [];
  prepared = [];
  dropUnwanted();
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
  const name = useSyncExternalStore(subscribe, voiceName, () => MIX_MALE);
  const choice = useSyncExternalStore(subscribe, voiceChoice, () => "mix" as VoiceChoice);
  const state = useSyncExternalStore(subscribe, () => snap, () => SERVER);
  const ok = useSyncExternalStore(subscribe, supported, () => false);
  return { on, name, choice, talking: state.talking, loading: state.loading, supported: ok };
}
