import type { CSSProperties } from "react";
import type { LucideIcon as Icon } from "lucide-react";

export const TONES = {
  gold: ["#ffe5a3", "#c98d22"],
  green: ["#9ff0b9", "#24834c"],
  blue: ["#a9d6ff", "#2f62cf"],
  red: ["#ffaa9a", "#c93a30"],
  violet: ["#ddc1ff", "#6c43cc"],
  teal: ["#9ff0e4", "#1f7f86"],
  orange: ["#ffc999", "#d4602a"],
} as const;

export type Tone = keyof typeof TONES;

/** A tone's colour for a glyph on a plain surface: its light shade in dark mode, its deep shade in light mode. */
export const ink = (light: string, dark: string) => `light-dark(${dark}, ${light})`;

/** An icon tile's look: flat grey, or lit gold when it is the selected one. */
export const tile = (on: boolean): CSSProperties =>
  on
    ? { background: "var(--accent-soft)", boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--gold) 35%, transparent)", color: "var(--gold)" }
    : { background: "var(--surface-2)", boxShadow: "inset 0 0 0 1px var(--line)", color: "var(--muted)" };

/** A flat tile with a line icon in the feature's colour: the icon for each feature. */
export function FeatureIcon({ icon: Glyph, tone = "gold", size = 46 }: { icon: Icon; tone?: Tone; size?: number }) {
  const [light, dark] = TONES[tone];
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center"
      style={{ ...tile(false), width: size, height: size, borderRadius: size * 0.28, color: ink(light, dark) }}
    >
      <Glyph size={size * 0.46} strokeWidth={1.75} />
    </span>
  );
}
