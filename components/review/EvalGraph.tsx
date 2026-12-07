"use client";

import { useRef, useState } from "react";
import type { Label } from "@/lib/analysis/types";
import { labelColor } from "./LabelBadge";

const DOT_LABELS: Label[] = ["brilliant", "great", "miss", "mistake", "blunder"];

/** Smooth path through points (Catmull-Rom converted to cubic Béziers). */
function smoothPath(pts: [number, number][]): string {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const t = 0.18;
    const c1x = p1[0] + (p2[0] - p0[0]) * t;
    const c1y = p1[1] + (p2[1] - p0[1]) * t;
    const c2x = p2[0] - (p3[0] - p1[0]) * t;
    const c2y = p2[1] - (p3[1] - p1[1]) * t;
    d += ` C${c1x} ${c1y} ${c2x} ${c2y} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

/**
 * The game graph: White's win % over the game. Click or drag to jump to a move.
 * Turning points get a coloured dot.
 */
export function EvalGraph({
  whiteWin,
  labels,
  sans,
  ply,
  onSelect,
  height = 96,
}: {
  whiteWin: number[];
  labels: Label[];
  sans: string[];
  ply: number;
  onSelect: (ply: number) => void;
  height?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const n = whiteWin.length - 1;
  const xAt = (i: number) => (n === 0 ? 0 : (i / n) * 100);
  const yAt = (w: number) => 100 - Math.min(97, Math.max(3, w));

  const pts = whiteWin.map((w, i) => [xAt(i), yAt(w)] as [number, number]);
  const line = smoothPath(pts);
  const area = `${line} L100 100 L0 100 Z`;

  const plyFromEvent = (e: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    return Math.round(t * n);
  };

  return (
    <div
      ref={ref}
      className="relative w-full cursor-crosshair touch-none overflow-hidden rounded-[18px] border border-line shadow-[inset_0_1px_0_var(--highlight),0_12px_24px_-16px_rgb(0_0_0/0.8)]"
      style={{ height, background: "linear-gradient(180deg, var(--eval-black), color-mix(in srgb, var(--eval-black) 80%, #000))" }}
      onPointerDown={(e) => {
        (e.target as Element).setPointerCapture?.(e.pointerId);
        onSelect(plyFromEvent(e));
      }}
      onPointerMove={(e) => {
        const p = plyFromEvent(e);
        setHover(p);
        if (e.buttons === 1) onSelect(p);
      }}
      onPointerLeave={() => setHover(null)}
      role="slider"
      aria-label="Game graph"
      aria-valuemin={0}
      aria-valuemax={n}
      aria-valuenow={ply}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="kb-graph-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6f4ee" stopOpacity="0.96" />
            <stop offset="1" stopColor="#c9cdc4" stopOpacity="0.88" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#kb-graph-fill)" />
        <line x1="0" x2="100" y1="50" y2="50" stroke="rgb(120 128 140 / 0.55)" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray="2 4" />
        {/* Played-so-far tint */}
        <rect x="0" y="0" width={xAt(ply)} height="100" fill="var(--accent)" opacity="0.07" />
      </svg>

      {/* Current move */}
      <div
        className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-accent shadow-[0_0_8px_var(--accent)]"
        style={{ left: `${xAt(ply)}%`, transition: "left 160ms var(--ease-out)" }}
      />
      <div
        className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)] bg-accent shadow-[0_0_0_4px_rgb(255_255_255/0.25)]"
        style={{ left: `${xAt(ply)}%`, top: `${yAt(whiteWin[ply])}%`, transition: "left 160ms var(--ease-out), top 160ms var(--ease-out)" }}
      />
      {hover !== null && hover !== ply && (
        <div className="absolute inset-y-0 w-px -translate-x-1/2 bg-[rgb(128_128_128/0.7)]" style={{ left: `${xAt(hover)}%` }} />
      )}

      {/* Turning points */}
      {labels.map((label, i) =>
        DOT_LABELS.includes(label) ? (
          <span
            key={i}
            className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: `${xAt(i + 1)}%`,
              top: `${yAt(whiteWin[i + 1])}%`,
              background: labelColor(label),
              boxShadow: `0 0 0 2px var(--surface), 0 0 8px ${labelColor(label)}`,
            }}
          />
        ) : null,
      )}

      {hover !== null && hover > 0 && (
        <span
          className="pointer-events-none absolute top-2 -translate-x-1/2 rounded-lg bg-surface px-2 py-1 font-mono text-[11px] font-medium text-text shadow-lg ring-1 ring-line"
          style={{ left: `clamp(30px, ${xAt(hover)}%, calc(100% - 30px))` }}
        >
          {Math.floor((hover - 1) / 2) + 1}
          {hover % 2 === 1 ? "." : "…"}
          {sans[hover - 1]}
        </span>
      )}
    </div>
  );
}
