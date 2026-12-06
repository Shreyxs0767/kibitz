/**
 * Sound effects, synthesised with the Web Audio API (no audio files, so
 * nothing to license). The browser only allows audio after a click or key
 * press, which every move here follows.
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

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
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
  src.connect(band).connect(g).connect(ac.destination);
  src.start(at);
  src.stop(at + length + 0.02);

  const osc = ac.createOscillator();
  osc.frequency.setValueAtTime(body * 1.6, at);
  osc.frequency.exponentialRampToValueAtTime(body, at + 0.05);
  const og = ac.createGain();
  og.gain.setValueAtTime(gain * 0.7, at);
  og.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
  osc.connect(og).connect(ac.destination);
  osc.start(at);
  osc.stop(at + 0.1);
}

/** A soft bell tone. */
function tone(at: number, freq: number, { gain = 0.16, length = 0.35, type = "sine" as OscillatorType } = {}) {
  const ac = audio();
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(g).connect(ac.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

export function play(name: SoundName) {
  if (typeof window === "undefined" || !soundOn()) return;
  try {
    const t = audio().currentTime + 0.005;
    switch (name) {
      case "move":
        return knock(t);
      case "capture":
        knock(t, { freq: 2300, body: 120, gain: 0.65, length: 0.09 });
        return knock(t + 0.035, { freq: 1400, body: 90, gain: 0.35 });
      case "castle":
        knock(t);
        return knock(t + 0.11, { freq: 1500 });
      case "check":
        knock(t, { gain: 0.55 });
        return tone(t + 0.02, 987.8, { gain: 0.12, length: 0.3, type: "triangle" });
      case "promote":
        knock(t);
        tone(t + 0.03, 659.3, { length: 0.25 });
        return tone(t + 0.12, 987.8, { length: 0.4 });
      case "start":
        tone(t, 523.3, { gain: 0.12 });
        return tone(t + 0.1, 784, { gain: 0.12, length: 0.5 });
      case "end":
        tone(t, 523.3, { gain: 0.12, length: 0.7 });
        tone(t + 0.08, 659.3, { gain: 0.1, length: 0.7 });
        return tone(t + 0.16, 784, { gain: 0.1, length: 0.9 });
      case "correct":
        tone(t, 784, { gain: 0.13, length: 0.2 });
        return tone(t + 0.09, 1174.7, { gain: 0.13, length: 0.4 });
      case "wrong":
        tone(t, 220, { gain: 0.12, length: 0.18, type: "triangle" });
        return tone(t + 0.1, 174.6, { gain: 0.12, length: 0.3, type: "triangle" });
      case "sparkle":
        return [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(t + i * 0.06, f, { gain: 0.08, length: 0.45 }));
      case "click":
        return knock(t, { freq: 3200, body: 400, gain: 0.08, length: 0.03 });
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
