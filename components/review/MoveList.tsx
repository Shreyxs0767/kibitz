"use client";

import { useEffect, useRef } from "react";
import type { ReviewMove } from "@/lib/analysis/review";
import { LABEL_NAMES, type Label } from "@/lib/analysis/types";
import { LabelBadge, labelColor } from "./LabelBadge";

const SHOW_BADGE: Label[] = ["brilliant", "great", "best", "book", "inaccuracy", "mistake", "miss", "blunder"];

export function MoveList({ moves, ply, onSelect }: { moves: ReviewMove[]; ply: number; onSelect: (ply: number) => void }) {
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the current move in view by scrolling only this list: scrollIntoView would
  // scroll the whole page on phones, where the list isn't its own scroll box
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-ply="${ply}"]`);
    if (!list || !el) return;
    const d = el.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (d < 0 || d > list.clientHeight - el.offsetHeight) list.scrollTop += d - list.clientHeight / 2;
  }, [ply]);

  const rows: [ReviewMove, ReviewMove | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);

  return (
    <div ref={listRef} className="quiet-scroll h-full overflow-y-auto pr-1">
      <ol className="space-y-0.5">
        {rows.map(([w, b], r) => (
          <li key={r} className="grid grid-cols-[2.25rem_1fr_1fr] items-center gap-1 border-b border-line/60 last:border-0">
            <span className="font-mono text-[11.5px] tabular-nums text-faint">{r + 1}.</span>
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
      className={`my-1 flex h-8 items-center gap-2 rounded-xl px-2 text-left text-[14px] font-semibold transition-colors duration-100 ${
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
