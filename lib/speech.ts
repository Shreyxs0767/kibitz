/**
 * Kibby's voice: reads coach comments aloud with the browser's built-in
 * speech (Web Speech API). Free, offline on most systems, nothing to download.
 */
import { useSyncExternalStore } from "react";

const KEY = "kibitz-voice";
const listeners = new Set<() => void>();
let speaking = false;

const supported = () => typeof window !== "undefined" && "speechSynthesis" in window;
const emit = () => listeners.forEach((l) => l());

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

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Prefer a natural-sounding English voice when the system has one. */
function pickVoice(): SpeechSynthesisVoice | null {
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
  const prefer = [/natural/i, /google uk english male/i, /daniel/i, /google us english/i, /alex/i, /samantha/i];
  for (const re of prefer) {
    const v = voices.find((x) => re.test(x.name));
    if (v) return v;
  }
  return voices.find((v) => v.localService) ?? voices[0] ?? null;
}

/** Says `text`, cutting off whatever Kibby was saying before. */
export function speak(text: string) {
  if (!supported() || !voiceOn() || !text) return;
  speechSynthesis.cancel();
  // Chess notation reads badly aloud: "Nf3+" -> "Knight f3, check"
  const u = new SpeechSynthesisUtterance(spoken(text));
  const voice = pickVoice();
  if (voice) u.voice = voice;
  u.rate = 1.02;
  u.pitch = 1;
  const set = (on: boolean) => () => {
    speaking = on;
    emit();
  };
  u.onstart = set(true);
  u.onend = set(false);
  u.onerror = set(false);
  speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (!supported()) return;
  speechSynthesis.cancel();
  speaking = false;
  emit();
}

const PIECES: Record<string, string> = { K: "King", Q: "Queen", R: "Rook", B: "Bishop", N: "Knight" };

/** Turns SAN moves inside a sentence into words a speech engine can say. */
export function spoken(text: string): string {
  return text
    .replace(/\bO-O-O\b/g, "castles queenside")
    .replace(/\bO-O\b/g, "castles kingside")
    .replace(/\b([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(=([QRBN]))?([+#])?/g, (m, piece, file, rank, x, to, _p, promo, check) => {
      // Leave ordinary words alone: a SAN move always has a square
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

export function useVoice() {
  const on = useSyncExternalStore(subscribe, voiceOn, () => true);
  const talking = useSyncExternalStore(subscribe, () => speaking, () => false);
  const ok = useSyncExternalStore(subscribe, supported, () => false);
  return { on, talking, supported: ok };
}
