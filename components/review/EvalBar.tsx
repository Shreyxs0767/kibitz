import type { Score } from "@/lib/analysis/types";

function barText(score: Score | null, result: string | null): string {
  if (result) return result;
  if (!score) return "";
  if (score.type === "mate") return `M${Math.abs(score.value)}`;
  const v = Math.abs(score.value) / 100;
  return v >= 10 ? v.toFixed(0) : v.toFixed(1);
}

/**
 * Vertical evaluation bar. The white part grows from White's side.
 * Uses win % (not raw centipawns) so small edges are visible and big ones don't overflow.
 */
export function EvalBar({
  whiteWin,
  score,
  flipped,
  result,
}: {
  whiteWin: number;
  score: Score | null;
  flipped: boolean;
  result: string | null;
}) {
  const whiteAhead = result ? result.startsWith("1-") : score ? (score.type === "mate" ? score.value > 0 : score.value >= 0) : true;
  const text = barText(score, result);
  // White's share of the bar, clamped so both colours stay visible
  const share = Math.min(0.97, Math.max(0.03, whiteWin / 100));
  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-[4px] ring-1 ring-line-strong"
      style={{ background: "var(--eval-black)" }}
      role="meter"
      aria-label="Evaluation"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(whiteWin)}
      aria-valuetext={text}
    >
      <div
        className="absolute inset-0"
        style={{
          background: "var(--eval-white)",
          transformOrigin: flipped ? "top" : "bottom",
          transform: `scaleY(${share})`,
          transition: "transform 380ms var(--ease-out)",
        }}
      />
      <div className="absolute inset-y-1/2 h-px w-full bg-[rgb(128_128_128/0.5)]" />
      {text && (
        <span
          className="absolute inset-x-0 text-center font-mono text-[10px] font-semibold leading-none tracking-tight"
          style={{
            [whiteAhead !== flipped ? "bottom" : "top"]: 6,
            color: whiteAhead ? "#2a2e34" : "#eef0f2",
          }}
        >
          {text}
        </span>
      )}
    </div>
  );
}
