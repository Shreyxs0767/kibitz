import type { ReviewMove } from "@/lib/analysis/review";
import { LABEL_NAMES } from "@/lib/analysis/types";
import { formatScore } from "@/lib/analysis/winPercent";
import { LabelBadge, labelColor } from "./LabelBadge";
import { moodFor, Owl } from "./Owl";

/** Splits "Nf6 is a blunder. It allows mate in 1." into a headline and the rest. */
function splitExplanation(text: string): [string, string] {
  const m = /^(.+?[.!])\s+(.*)$/.exec(text);
  if (!m) return [text.replace(/\.$/, ""), ""];
  return [m[1].replace(/\.$/, ""), m[2]];
}

const moveNumber = (m: ReviewMove) => `${Math.floor(m.ply / 2) + 1}${m.color === "w" ? "." : "…"}`;

/**
 * Kibby's speech bubble. Tinted with the move's label colour, so you can
 * read how good a move was at a glance.
 */
export function CoachCard({
  move,
  summary,
  compact = false,
  children,
}: {
  move: ReviewMove | null;
  summary: string;
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const tint = move ? labelColor(move.label) : "var(--accent)";
  return (
    <div className="flex items-start gap-2.5">
      <div className="pt-1">
        <Owl mood={moodFor(move?.label ?? null)} size={compact ? 44 : 58} />
      </div>
      <div
        className="relative min-w-0 flex-1 rounded-2xl px-4 py-3"
        style={{
          background: `color-mix(in srgb, ${tint} 11%, var(--surface-2))`,
          border: `1px solid color-mix(in srgb, ${tint} 28%, transparent)`,
          transition: "background-color 200ms ease, border-color 200ms ease",
        }}
      >
        {/* bubble tail */}
        <span
          aria-hidden
          className="absolute -left-[6px] top-5 h-3 w-3 rotate-45"
          style={{
            background: `color-mix(in srgb, ${tint} 11%, var(--surface-2))`,
            borderLeft: `1px solid color-mix(in srgb, ${tint} 28%, transparent)`,
            borderBottom: `1px solid color-mix(in srgb, ${tint} 28%, transparent)`,
          }}
        />
        {move ? <MoveComment move={move} compact={compact} /> : <Overview summary={summary} compact={compact} />}
        {children}
      </div>
    </div>
  );
}

function Overview({ summary, compact }: { summary: string; compact: boolean }) {
  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-accent">Game review</p>
      <p className={`mt-1 leading-relaxed text-text ${compact ? "text-[14px]" : "text-[15px]"}`}>{summary}</p>
    </div>
  );
}

function MoveComment({ move, compact }: { move: ReviewMove; compact: boolean }) {
  const [headline, rest] = splitExplanation(move.explanation);
  const color = labelColor(move.label);
  return (
    // key replays a quick fade when the move changes
    <div key={move.ply} className="animate-[coach-in_160ms_var(--ease-out)]">
      <div className="flex items-center gap-2.5">
        <LabelBadge label={move.label} size={compact ? 26 : 30} />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase leading-none tracking-[0.08em]" style={{ color }}>
            {LABEL_NAMES[move.label]}
          </p>
          <p className={`mt-1 truncate font-semibold leading-tight tracking-tight ${compact ? "text-[16px]" : "text-[18px]"}`}>
            <span className="font-mono text-[0.8em] font-medium text-faint">{moveNumber(move)}</span>
            {move.san}
          </p>
        </div>
        {move.evalAfter && (
          <span
            className="rounded-lg px-2 py-1 font-mono text-[12px] font-semibold tabular-nums"
            style={
              (move.evalAfter.type === "mate" ? move.evalAfter.value > 0 : move.evalAfter.value >= 0)
                ? { background: "var(--eval-white)", color: "#22262c" }
                : { background: "var(--eval-black)", color: "#eef0f2" }
            }
          >
            {formatScore(move.evalAfter)}
          </span>
        )}
      </div>
      <p className={`mt-2 leading-relaxed text-muted ${compact ? "text-[13.5px]" : "text-[14.5px]"}`}>
        {rest && !/checkmate/.test(headline) ? rest : move.explanation}
      </p>
    </div>
  );
}
