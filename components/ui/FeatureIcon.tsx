import type { Icon } from "@phosphor-icons/react";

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

/** A glossy, app-icon style tile with a white glyph: the icon for each feature. */
export function FeatureIcon({ icon: Glyph, tone = "gold", size = 46 }: { icon: Icon; tone?: Tone; size?: number }) {
  const [light, dark] = TONES[tone];
  return (
    <span
      aria-hidden
      className="relative grid shrink-0 place-items-center overflow-hidden"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background: `linear-gradient(155deg, ${light} 0%, ${dark} 78%)`,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.55), inset 0 -4px 8px rgb(0 0 0 / 0.18), 0 12px 24px -12px ${dark}`,
      }}
    >
      <span className="absolute inset-x-[8%] top-[5%] h-[46%] bg-gradient-to-b from-white/45 to-white/0" style={{ borderRadius: size * 0.24 }} />
      <Glyph size={size * 0.52} weight="fill" color="#fff" className="relative drop-shadow-[0_2px_2px_rgb(0_0_0/0.28)]" />
    </span>
  );
}
