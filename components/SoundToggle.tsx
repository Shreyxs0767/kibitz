"use client";

import { Volume2 as SpeakerHigh, VolumeX as SpeakerSlash } from "lucide-react";
import { useSyncExternalStore } from "react";
import { play, setSoundOn, soundOn, subscribeSound } from "@/lib/sound";

export function SoundToggle() {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => true);
  return (
    <button
      onClick={() => {
        setSoundOn(!on);
        if (!on) play("move");
      }}
      className="pressable grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-text"
      aria-label={on ? "Mute sounds" : "Turn sounds on"}
      aria-pressed={!on}
    >
      {on ? <SpeakerHigh size={18} /> : <SpeakerSlash size={18} />}
    </button>
  );
}
