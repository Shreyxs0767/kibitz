import { describe, expect, it } from "vitest";
import { parts, pickVoice, speechRange } from "@/lib/speech";

const v = (name: string, lang = "en-US") => ({ name, lang }) as SpeechSynthesisVoice;

describe("pickVoice", () => {
  const phone = [v("Albert"), v("Bad News"), v("Aaron"), v("Samantha"), v("Ava (Premium)"), v("Daniel", "en-GB"), v("Zarvox"), v("Amélie", "fr-CA")];

  it("picks a natural woman's voice for Kibby, preferring premium downloads", () => {
    expect(pickVoice(phone, false)?.name).toBe("Ava (Premium)");
    expect(pickVoice([v("Albert"), v("Samantha")], false)?.name).toBe("Samantha");
  });

  it("picks a man's voice for Michael and never a novelty voice", () => {
    expect(pickVoice(phone, true)?.name).toBe("Daniel");
    expect(pickVoice([v("Albert"), v("Zarvox")], false)).toBeNull();
  });
});

describe("speechRange", () => {
  it("cuts the model's padded silence down to a sliver either side", () => {
    const rate = 1000;
    const clip = new Float32Array(1000); // 1 s: silence, 0.3 s of speech in the middle, silence
    for (let i = 350; i < 650; i++) clip[i] = Math.sin(i) * 0.5 + (i % 2 ? 0.2 : -0.2);
    const [start, end] = speechRange(clip, rate);
    expect(start).toBe(330); // 20 ms before the speech
    expect(end).toBe(710); // 60 ms after it
  });

  it("keeps a silent clip from breaking", () => {
    expect(speechRange(new Float32Array(10), 1000)).toEqual([0, 10]);
  });
});

describe("parts", () => {
  it("cuts only a long first sentence at commas and keeps later sentences whole", () => {
    expect(parts("You played well, kept your pieces safe, and won the endgame cleanly. Then, later, you blundered a rook.")).toEqual([
      "You played well,",
      "kept your pieces safe,",
      "and won the endgame cleanly.",
      "Then, later, you blundered a rook.",
    ]);
  });
});
