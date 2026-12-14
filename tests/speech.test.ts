import { describe, expect, it } from "vitest";
import { pickVoice } from "@/lib/speech";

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
