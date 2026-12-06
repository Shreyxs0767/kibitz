"use client";

import { CaretDown } from "@phosphor-icons/react";
import { useState } from "react";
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
const COLORS: Color[] = ["w", "b"];

/** Game report: accuracy rings, estimated rating, phases, and label counts. */
export function Summary({ review }: { review: Review }) {
  const [allRows, setAllRows] = useState(false);
  const used = ROWS.filter((l) => review.players.w.counts[l] + review.players.b.counts[l] > 0);
  const rows = allRows ? ROWS : used;

  return (
    <div className="space-y-3">
      {/* Players */}
      <div className="grid grid-cols-2 gap-2">
        {COLORS.map((c, i) => {
          const p = review.players[c];
          const tone = accuracyTone(p.accuracy);
          return (
            <div
              key={c}
              className="rise-in relative flex min-w-0 flex-col items-center overflow-hidden rounded-2xl border border-line bg-surface-2 px-2.5 pb-3 pt-3 shadow-[inset_0_1px_0_var(--highlight)]"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-24"
                style={{ background: `radial-gradient(70% 90% at 50% 0%, color-mix(in srgb, ${tone} 18%, transparent), transparent)` }}
              />
              <div className="relative flex w-full min-w-0 items-center justify-center gap-1.5">
                <Avatar name={p.name} color={c} size={20} />
                <span className="truncate text-[13px] font-semibold">{p.name}</span>
              </div>
              <div className="relative mt-2">
                <AccuracyRing value={p.accuracy} size={84} />
              </div>
              <p className="relative mt-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">Accuracy</p>
              <div className="relative mt-2.5 w-full border-t border-line pt-2 text-center">
                <p className="whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">Played like</p>
                <p className="font-serif text-[22px] font-medium leading-tight tabular-nums text-[#f1cd76]">{p.estimatedRating ?? "—"}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Phases */}
      <Section title="By phase" delay={140} review={review}>
        {PHASES.map((ph) => (
          <div key={ph.id} className="grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem] items-center gap-1.5 rounded-xl px-2 py-1.5">
            <span className="truncate text-[13px] text-muted">{ph.label}</span>
            {COLORS.map((c) => {
              const acc = review.players[c].phaseAccuracy[ph.id];
              const tone = accuracyTone(acc);
              return (
                <span
                  key={c}
                  className="rounded-lg py-1 text-center font-mono text-[13px] font-semibold tabular-nums"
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
      </Section>

      {/* Label counts */}
      <Section title="Every move" delay={210} review={review}>
        {rows.map((l) => {
          const w = review.players.w.counts[l];
          const b = review.players.b.counts[l];
          const none = w + b === 0;
          return (
            <div key={l} className={`grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem] items-center gap-1.5 rounded-xl px-2 py-1 ${none ? "opacity-40" : ""}`}>
              <span className="flex min-w-0 items-center gap-2">
                <LabelBadge label={l} size={20} />
                <span className="truncate text-[13px] font-medium" style={{ color: none ? undefined : labelColor(l) }}>
                  {LABEL_NAMES[l]}
                </span>
              </span>
              <Count n={w} label={l} />
              <Count n={b} label={l} />
            </div>
          );
        })}
        {used.length < ROWS.length && (
          <button
            type="button"
            onClick={() => setAllRows((v) => !v)}
            className="mt-1 flex w-full items-center justify-center gap-1 rounded-xl py-1.5 text-[12px] font-semibold text-faint hover:bg-surface-3 hover:text-text"
          >
            {allRows ? "Hide empty labels" : `Show all ${ROWS.length} labels`}
            <CaretDown size={12} weight="bold" className={`transition-transform duration-200 ${allRows ? "rotate-180" : ""}`} />
          </button>
        )}
      </Section>
    </div>
  );
}

/** A titled block with the two players' avatars as column heads. */
function Section({ title, delay, review, children }: { title: string; delay: number; review: Review; children: React.ReactNode }) {
  return (
    <div className="rise-in rounded-2xl border border-line bg-surface-2 p-1.5 shadow-[inset_0_1px_0_var(--highlight)]" style={{ animationDelay: `${delay}ms` }}>
      <div className="grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem] items-center gap-1.5 px-2 pb-1 pt-1.5">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">{title}</span>
        {COLORS.map((c) => (
          <span key={c} className="grid place-items-center" title={review.players[c].name}>
            <Avatar name={review.players[c].name} color={c} size={18} />
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}

function Count({ n, label }: { n: number; label: Label }) {
  return (
    <span
      className="grid h-7 place-items-center rounded-lg font-mono text-[13px] font-semibold tabular-nums"
      style={n ? { background: `color-mix(in srgb, ${labelColor(label)} 16%, transparent)`, color: labelColor(label) } : { color: "var(--faint)" }}
    >
      {n}
    </span>
  );
}
