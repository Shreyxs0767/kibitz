"use client";

import type { Label } from "@/lib/analysis/types";
import { useVoice, VOICES } from "@/lib/speech";

export type Mood = "happy" | "delighted" | "thinking" | "worried" | "shocked";

export function moodFor(label: Label | null): Mood {
  switch (label) {
    case "brilliant":
    case "great":
      return "delighted";
    case "inaccuracy":
      return "thinking";
    case "mistake":
    case "miss":
      return "worried";
    case "blunder":
      return "shocked";
    default:
      return "happy";
  }
}

/**
 * Coach Kibby: a friendly human coach whose face reacts to each move.
 * While `talking`, the mouth flaps between two frames in time with the voice.
 * The face matches the chosen voice: a woman for female voices, a man for male ones.
 * Faces from DiceBear Avataaars (Pablo Stanley, free for commercial use).
 */
export function Coach({ mood = "happy", size = 56, talking = false }: { mood?: Mood; size?: number; talking?: boolean }) {
  const { name } = useVoice();
  const dir = VOICES.find((v) => v.id === name)?.coach === "male" ? "/coach" : "/coach/f";
  return (
    <span
      aria-hidden
      className="relative block shrink-0 overflow-hidden rounded-full shadow-[0_12px_26px_-12px_rgb(0_0_0/0.85),inset_0_1px_0_rgb(255_255_255/0.4)] ring-2 ring-gold/70"
      style={{ width: size, height: size, background: "radial-gradient(120% 90% at 30% 15%, #fde9b4, #3f9459 70%, #1d5a35)" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny local SVGs, swapped instantly */}
      <img src={`${dir}/${mood}-idle.svg`} alt="" draggable={false} className="absolute inset-0 h-full w-full translate-y-[6%] scale-[1.08]" />
      {talking && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${dir}/${mood}-talk.svg`} alt="" draggable={false} className="coach-mouth absolute inset-0 h-full w-full translate-y-[6%] scale-[1.08]" />
      )}
    </span>
  );
}
