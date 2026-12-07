/**
 * Sound effects. Piece moves are real wood recordings (from PyChess, GPL-3.0,
 * in public/sounds); the chimes are synthesised with the Web Audio API.
 * The browser only allows audio after a click or key press.
 */

export type SoundName =
  | "move"
  | "capture"
  | "check"
  | "castle"
  | "promote"
  | "start"
  | "end"
  | "correct"
  | "wrong"
  | "click"
  | "sparkle";

const KEY = "kibitz-sound";
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;
let master: AudioNode | null = null;
let noise: AudioBuffer | null = null;

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  listeners.forEach((l) => l());
}

export function subscribeSound(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Recorded samples and how loud to play each (the files are quiet). */
const SAMPLES = { move: 1.7, capture: 1.3, castle: 1.4 } as const;
type Sample = keyof typeof SAMPLES;
const buffers: Partial<Record<Sample, AudioBuffer>> = {};
let fetched: Promise<[Sample, ArrayBuffer][]> | null = null;

/** Starts downloading the samples; they are decoded on the first click or key press. */
export function warmSounds() {
  if (typeof window === "undefined" || fetched) return;
  fetched = Promise.all(
    (Object.keys(SAMPLES) as Sample[]).map(async (n) => [n, await (await fetch(`/sounds/${n}.wav`)).arrayBuffer()] as [Sample, ArrayBuffer]),
  ).catch(() => []);
  const unlock = () => void audio();
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
}

/** The one AudioContext for the whole site (effects and Kibby's voice), unlocked on the first click or key press. */
export function audio() {
  if (!ctx) {
    const ac = (ctx = new AudioContext());
    // Everything plays through a limiter, so sounds can be loud without crackling when they overlap
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 0;
    limiter.ratio.value = 12;
    limiter.connect(ac.destination);
    master = limiter;
    noise = ac.createBuffer(1, ac.sampleRate * 0.25, ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    warmSounds();
    void fetched?.then((files) =>
      files.forEach(([n, bytes]) => ac.decodeAudioData(bytes).then((b) => (buffers[n] = b), () => {})),
    );
  }
  if (ctx.state !== "running") void ctx.resume();
  return ctx;
}

/** Where every sound connects: the shared limiter in front of the speakers. */
export function output(): AudioNode {
  audio();
  return master!;
}

/** Plays a recorded sample; falls back to a synthesised knock until it has loaded. */
function sample(name: Sample, at: number, volume = 1) {
  const ac = audio();
  const buffer = buffers[name];
  if (!buffer) return knock(at, { gain: 0.35 * volume });
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const g = ac.createGain();
  g.gain.value = SAMPLES[name] * volume;
  src.connect(g).connect(output());
  src.start(at);
}

/** A wooden "tock": filtered noise click plus a short low thump. */
function knock(at: number, { freq = 1700, body = 150, gain = 0.5, length = 0.07 } = {}) {
  const ac = audio();
  const src = ac.createBufferSource();
  src.buffer = noise;
  const band = ac.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = freq;
  band.Q.value = 1.4;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + length);
  src.connect(band).connect(g).connect(output());
  src.start(at);
  src.stop(at + length + 0.02);

  const osc = ac.createOscillator();
  osc.frequency.setValueAtTime(body * 1.6, at);
  osc.frequency.exponentialRampToValueAtTime(body, at + 0.05);
  const og = ac.createGain();
  og.gain.setValueAtTime(gain * 0.7, at);
  og.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
  osc.connect(og).connect(output());
  osc.start(at);
  osc.stop(at + 0.1);
}

/** A soft, round "pop" for buttons and page switches: a quick downward sine, no sharp edge. */
function pop(at: number) {
  const ac = audio();
  const osc = ac.createOscillator();
  osc.type = "sine";
  // Pitched high enough for laptop and phone speakers, which barely play low notes
  osc.frequency.setValueAtTime(1100, at);
  osc.frequency.exponentialRampToValueAtTime(620, at + 0.06);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.32, at + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
  osc.connect(g).connect(output());
  osc.start(at);
  osc.stop(at + 0.13);
}

/** A soft bell tone. */
function tone(at: number, freq: number, { gain = 0.07, length = 0.35, type = "sine" as OscillatorType } = {}) {
  const ac = audio();
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(g).connect(output());
  osc.start(at);
  osc.stop(at + length + 0.02);
}

export function play(name: SoundName) {
  if (typeof window === "undefined" || !soundOn()) return;
  try {
    const t = audio().currentTime + 0.005;
    switch (name) {
      case "move":
        return sample("move", t);
      case "capture":
        return sample("capture", t);
      case "castle":
        return sample("castle", t);
      case "check":
        // The normal move, then a soft two-note chime instead of a sharp knock
        sample("move", t);
        tone(t + 0.04, 659.25, { gain: 0.045, length: 0.5 });
        return tone(t + 0.04, 987.77, { gain: 0.018, length: 0.4 });
      case "promote":
        sample("move", t);
        return tone(t + 0.05, 1046.5, { gain: 0.05, length: 0.5 });
      case "start":
        return sample("move", t, 0.8);
      case "end":
        tone(t, 523.3, { gain: 0.06, length: 0.9 });
        tone(t + 0.12, 659.3, { gain: 0.05, length: 0.9 });
        return tone(t + 0.24, 784, { gain: 0.05, length: 1.1 });
      case "correct":
        tone(t, 880, { gain: 0.06, length: 0.25 });
        return tone(t + 0.1, 1318.5, { gain: 0.06, length: 0.5 });
      case "wrong":
        return tone(t, 311.1, { gain: 0.07, length: 0.3 });
      case "sparkle":
        return [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(t + i * 0.07, f, { gain: 0.035, length: 0.5 }));
      case "click":
        return pop(t);
    }
  } catch {
    // Audio is a nicety: never let it break a move
  }
}

/** Picks the right sound for a move from its SAN, e.g. "Nxe5+". */
export function moveSound(san: string): SoundName {
  if (san.includes("+") || san.includes("#")) return "check";
  if (san.includes("=")) return "promote";
  if (san.startsWith("O-O")) return "castle";
  if (san.includes("x")) return "capture";
  return "move";
}
