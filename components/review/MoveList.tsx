"use client";

import { useEffect, useRef } from "react";
import type { ReviewMove } from "@/lib/analysis/review";
import { LABEL_NAMES, type Label } from "@/lib/analysis/types";
import { LabelBadge, labelColor } from "./LabelBadge";

const SHOW_BADGE: Label[] = ["brilliant", "great", "best", "book", "inaccuracy", "mistake", "miss", "blunder"];

export function MoveList({ moves, ply, onSelect }: { moves: ReviewMove[]; ply: number; onSelect: (ply: number) => void }) {
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the current move in view
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-ply="${ply}"]`)?.scrollIntoView({ block: "nearest" });
  }, [ply]);

  const rows: [ReviewMove, ReviewMove | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);

  return (
    <div ref={listRef} className="quiet-scroll h-full overflow-y-auto pr-1">
      <ol className="space-y-0.5">
        {rows.map(([w, b], r) => (
          <li key={r} className={`grid grid-cols-[2rem_1fr_1fr] items-center gap-1 rounded-xl px-1 ${r % 2 ? "" : "bg-surface-2/60"}`}>
            <span className="pl-1 font-mono text-[12px] text-faint">{r + 1}</span>
            <MoveCell move={w} active={ply === w.ply + 1} onSelect={onSelect} />
            {b ? <MoveCell move={b} active={ply === b.ply + 1} onSelect={onSelect} /> : <span />}
          </li>
        ))}
      </ol>
    </div>
  );
}

function MoveCell({ move, active, onSelect }: { move: ReviewMove; active: boolean; onSelect: (ply: number) => void }) {
  const color = labelColor(move.label);
  return (
    <button
      data-ply={move.ply + 1}
      onClick={() => onSelect(move.ply + 1)}
      className={`my-0.5 flex h-8 items-center gap-2 rounded-lg px-2 text-left text-[14px] font-semibold transition-colors duration-100 ${
        active ? "text-text" : "text-muted hover:bg-surface-3 hover:text-text"
      }`}
      style={active ? { background: `color-mix(in srgb, ${color} 20%, var(--surface-3))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 45%, transparent)` } : undefined}
      aria-current={active ? "step" : undefined}
      aria-label={`${Math.floor(move.ply / 2) + 1}${move.color === "w" ? "." : "..."} ${move.san}, ${LABEL_NAMES[move.label]}`}
    >
      {SHOW_BADGE.includes(move.label) ? <LabelBadge label={move.label} size={18} /> : <span className="w-[18px] shrink-0" />}
      <span className="truncate">{move.san}</span>
    </button>
  );
}
