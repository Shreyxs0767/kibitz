import type { Review } from "@/lib/analysis/review";
import { LABEL_NAMES, type Color, type Label, type Phase } from "@/lib/analysis/types";
import { accuracyTone, AccuracyRing } from "./AccuracyRing";
import { LabelBadge, labelColor } from "./LabelBadge";
import { Avatar } from "./PlayerStrip";

const ROWS: Label[] = ["brilliant", "great", "best", "excellent", "good", "book", "inaccuracy", "mistake", "miss", "blunder"];
const PHASES: { id: Phase; label: string }[] = [
  { id: "opening", label: "Opening" },
  { id: "middlegame", label: "Middlegame" },
  { id: "endgame", label: "Endgame" },
];

/** Game report: accuracy rings, estimated rating, phases, and label counts. */
export function Summary({ review }: { review: Review }) {
  const colors: Color[] = ["w", "b"];
  return (
    <div className="space-y-4">
      {/* Players */}
      <div className="grid grid-cols-2 gap-2.5">
        {colors.map((c, i) => {
          const p = review.players[c];
          return (
            <div
              key={c}
              className="rise-in flex flex-col items-center rounded-2xl border border-line bg-surface-2 px-3 pb-3.5 pt-3"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="flex w-full min-w-0 items-center justify-center gap-1.5">
                <Avatar name={p.name} color={c} size={20} />
                <span className="truncate text-[13px] font-medium">{p.name}</span>
              </div>
              <div className="mt-2.5">
                <AccuracyRing value={p.accuracy} />
              </div>
              <p className="mt-1 text-[11px] uppercase tracking-[0.08em] text-faint">Accuracy</p>
              <div className="mt-2.5 flex items-baseline gap-1.5 rounded-full bg-surface-3 px-2.5 py-1">
                <span className="text-[11px] text-muted">Played like</span>
                <span className="font-mono text-[13px] font-semibold tabular-nums">{p.estimatedRating ?? "—"}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Phases */}
      <div className="rise-in rounded-2xl border border-line bg-surface-2 p-1.5" style={{ animationDelay: "140ms" }}>
        {PHASES.map((ph) => (
          <div key={ph.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-xl px-2.5 py-2">
            <span className="text-[13px] text-muted">{ph.label}</span>
            {colors.map((c) => {
              const acc = review.players[c].phaseAccuracy[ph.id];
              const tone = accuracyTone(acc);
              return (
                <span
                  key={c}
                  className="w-14 rounded-lg py-1 text-center font-mono text-[13px] font-semibold tabular-nums"
                  style={{
                    background: acc === null ? "transparent" : `color-mix(in srgb, ${tone} 16%, transparent)`,
                    color: acc === null ? "var(--faint)" : tone,
                  }}
                >
                  {acc === null ? "—" : acc.toFixed(0)}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {/* Label counts */}
      <div className="rise-in rounded-2xl border border-line bg-surface-2 p-1.5" style={{ animationDelay: "210ms" }}>
        {ROWS.map((l) => {
          const w = review.players.w.counts[l];
          const b = review.players.b.counts[l];
          const none = w + b === 0;
          return (
            <div
              key={l}
              className={`grid grid-cols-[2.5rem_1fr_2.5rem] items-center rounded-xl px-1.5 py-1.5 ${none ? "opacity-40" : ""}`}
            >
              <Count n={w} label={l} />
              <span className="flex items-center justify-center gap-2">
                <LabelBadge label={l} size={20} />
                <span className="w-[5.5rem] text-[13px] font-medium" style={{ color: none ? undefined : labelColor(l) }}>
                  {LABEL_NAMES[l]}
                </span>
              </span>
              <Count n={b} label={l} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Count({ n, label }: { n: number; label: Label }) {
  return (
    <span
      className="mx-auto grid h-7 min-w-7 place-items-center rounded-lg px-1.5 font-mono text-[13px] font-semibold tabular-nums"
      style={n ? { background: `color-mix(in srgb, ${labelColor(label)} 16%, transparent)`, color: labelColor(label) } : { color: "var(--faint)" }}
    >
      {n}
    </span>
  );
}
