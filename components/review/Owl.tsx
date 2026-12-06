import type { Label } from "@/lib/analysis/types";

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

// Brow lines for each mood: [left eye, right eye] as SVG paths
const BROWS: Record<Mood, [string, string]> = {
  happy: ["M15 15.5 Q22 12.5 29 15", "M35 15 Q42 12.5 49 15.5"],
  delighted: ["M15 13.5 Q22 9.5 29 13", "M35 13 Q42 9.5 49 13.5"],
  thinking: ["M15 16 L29 16", "M35 13.5 Q42 9.5 49 12"],
  worried: ["M15 13 Q22 15 29 17", "M35 17 Q42 15 49 13"],
  shocked: ["M15 11.5 Q22 7.5 29 11", "M35 11 Q42 7.5 49 11.5"],
};

/**
 * Kibby, the Kibitz coach: an owl (the classic onlooker) whose face reacts
 * to each move. Original artwork.
 */
export function Owl({ mood = "happy", size = 56 }: { mood?: Mood; size?: number }) {
  const pupil = mood === "shocked" ? 2.6 : mood === "delighted" ? 4.6 : 4;
  const [bl, br] = BROWS[mood];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0 overflow-visible">
      {/* shadow */}
      <ellipse cx="32" cy="61" rx="17" ry="2.6" fill="rgb(0 0 0 / 0.25)" />
      {/* ear tufts */}
      <path d="M13 17 L9 3 L24 11Z" fill="#b97b25" />
      <path d="M51 17 L55 3 L40 11Z" fill="#b97b25" />
      {/* body */}
      <path d="M32 6C48 6 57 18 57 34c0 16-10 26-25 26S7 50 7 34C7 18 16 6 32 6Z" fill="#e3a744" />
      {/* wings */}
      <path d="M8.5 33c-1 9 2 17 8 21 1-8 0-15-8-21Z" fill="#c88a2e" />
      <path d="M55.5 33c1 9-2 17-8 21-1-8 0-15 8-21Z" fill="#c88a2e" />
      {/* belly */}
      <ellipse cx="32" cy="46" rx="13" ry="11" fill="#f3cf8a" />
      <path d="M26 44l2 2 2-2M34 44l2 2 2-2M30 50l2 2 2-2" stroke="#d9a85a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      {/* face discs */}
      <circle cx="22" cy="27" r="11.5" fill="#fbe8c4" />
      <circle cx="42" cy="27" r="11.5" fill="#fbe8c4" />
      {/* eyes */}
      <g className="owl-eye">
        <circle cx="22" cy="27" r="7.6" fill="#fff" />
        <circle cx="22" cy="27.5" r={pupil} fill="#1d1810" />
        <circle cx={22 + pupil * 0.35} cy={26.2} r={pupil * 0.32} fill="#fff" />
      </g>
      <g className="owl-eye">
        <circle cx="42" cy="27" r="7.6" fill="#fff" />
        <circle cx="42" cy="27.5" r={pupil} fill="#1d1810" />
        <circle cx={42 + pupil * 0.35} cy={26.2} r={pupil * 0.32} fill="#fff" />
      </g>
      {/* brows */}
      <path d={bl} stroke="#7a4e16" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d={br} stroke="#7a4e16" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      {/* beak */}
      {mood === "shocked" ? (
        <ellipse cx="32" cy="38" rx="2.6" ry="3.2" fill="#c96a26" />
      ) : (
        <path d="M28.5 34.5h7L32 40.5Z" fill="#d77429" />
      )}
      {/* sparkle when delighted */}
      {mood === "delighted" && (
        <path d="M55 8l1.2 3 3 1.2-3 1.2L55 16.4l-1.2-3-3-1.2 3-1.2Z" fill="#fff3d6" />
      )}
    </svg>
  );
}
