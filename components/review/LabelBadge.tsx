import { ArrowRight, BookOpenText, Check, Checks, Target, X } from "@phosphor-icons/react/dist/ssr";
import type { Label } from "@/lib/analysis/types";

const GLYPH: Partial<Record<Label, string>> = {
  brilliant: "!!",
  great: "!",
  inaccuracy: "?!",
  mistake: "?",
  blunder: "??",
};

const ICON = {
  best: Target,
  excellent: Checks,
  good: Check,
  book: BookOpenText,
  miss: X,
  forced: ArrowRight,
} as const;

export const labelColor = (label: Label) => `var(--l-${label})`;

/** Our own move-label badge: a soft squircle with a symbol or icon. */
export function LabelBadge({
  label,
  size = 20,
  fluid = false,
  className = "",
}: {
  label: Label;
  size?: number;
  /** Fill the parent box instead of a fixed size (used on the board). */
  fluid?: boolean;
  className?: string;
}) {
  const glyph = GLYPH[label];
  const Icon = (ICON as Record<string, typeof Target>)[label];
  if (fluid) {
    return (
      <span className="block h-full w-full" style={{ containerType: "inline-size" }} aria-hidden>
        <span
          className={`grid h-full w-full place-items-center font-bold text-white ${className}`}
          style={{
            borderRadius: "32%",
            background: labelColor(label),
            boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.3), 0 2px 4px rgb(0 0 0 / 0.3)",
            fontSize: glyph && glyph.length > 1 ? "50cqw" : "62cqw",
            letterSpacing: "-0.06em",
            lineHeight: 1,
          }}
        >
          {glyph ?? (Icon && <Icon weight="bold" style={{ width: "62%", height: "62%" }} />)}
        </span>
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center font-bold text-white ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        background: labelColor(label),
        boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.28), 0 1px 2px rgb(0 0 0 / 0.25)",
        fontSize: size * (glyph && glyph.length > 1 ? 0.5 : 0.6),
        letterSpacing: "-0.06em",
        lineHeight: 1,
      }}
    >
      {glyph ?? (Icon && <Icon size={size * 0.62} weight="bold" />)}
    </span>
  );
}
