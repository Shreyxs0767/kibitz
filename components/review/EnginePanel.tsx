"use client";

import { Chess } from "chess.js";
import type { PositionAnalysis } from "@/lib/analysis/types";
import { formatScore } from "@/lib/analysis/winPercent";
import { playUci } from "@/lib/analysis/material";

export const DEPTH_OPTIONS = [12, 16, 20, 24];
export const LINE_OPTIONS = [1, 2, 3];

/** Engine lines as SAN, e.g. "12. Qb3 Qe7 13. Nc3". */
function lineToSan(fen: string, pv: string[], max = 10): string {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of pv.slice(0, max)) {
    try {
      const fullmove = chess.moveNumber();
      const white = chess.turn() === "w";
      const m = playUci(chess, uci);
      out.push(white ? `${fullmove}. ${m.san}` : out.length === 0 ? `${fullmove}… ${m.san}` : m.san);
    } catch {
      break;
    }
  }
  return out.join(" ");
}

function Segmented<T extends number>({
  label,
  value,
  options,
  onChange,
  format,
}: {
  label: string;
  value: T;
  options: T[];
  onChange: (v: T) => void;
  format?: (v: T) => string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[13px] text-muted">{label}</span>
      <div className="flex rounded-lg bg-surface-2 p-0.5" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o}
            role="radio"
            aria-checked={o === value}
            onClick={() => onChange(o)}
            className={`pressable min-w-9 rounded-md px-2 py-1 font-mono text-[12px] ${
              o === value ? "bg-surface-3 text-text shadow-sm" : "text-muted hover:text-text"
            }`}
          >
            {format ? format(o) : o}
          </button>
        ))}
      </div>
    </div>
  );
}

export function EnginePanel({
  fen,
  result,
  running,
  depth,
  lines,
  onDepth,
  onLines,
  threats,
  onThreats,
  threat,
  gameOver,
}: {
  fen: string;
  result: PositionAnalysis | null;
  running: boolean;
  depth: number;
  lines: number;
  onDepth: (d: number) => void;
  onLines: (n: number) => void;
  threats: boolean;
  onThreats: (v: boolean) => void;
  threat: { san: string } | null;
  gameOver: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <Segmented label="Depth" value={depth} options={DEPTH_OPTIONS} onChange={onDepth} />
        <Segmented label="Lines" value={lines} options={LINE_OPTIONS} onChange={onLines} />
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-muted">Show threats</span>
          <button
            role="switch"
            aria-label="Show threats"
            aria-checked={threats}
            onClick={() => onThreats(!threats)}
            className="relative h-6 w-10 rounded-full transition-colors duration-150"
            style={{ background: threats ? "var(--l-blunder)" : "var(--surface-3)" }}
          >
            <span
              className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200"
              style={{ transform: threats ? "translateX(16px)" : "none", transitionTimingFunction: "var(--ease-out)" }}
            />
          </button>
        </div>
      </div>

      {threats && (
        <p className="rounded-lg px-3 py-2 text-[13px]" style={{ background: "color-mix(in srgb, var(--l-blunder) 14%, transparent)" }}>
          {threat ? (
            <>
              <span className="font-semibold" style={{ color: "var(--l-blunder)" }}>
                Threat:
              </span>{" "}
              {threat.san} <span className="text-muted">(red arrow)</span>
            </>
          ) : (
            <span className="text-muted">Looking for threats…</span>
          )}
        </p>
      )}

      <div className="space-y-1.5">
        {gameOver ? (
          <p className="text-[14px] text-muted">The game is over in this position.</p>
        ) : result ? (
          result.lines.map((l, i) => (
            <div key={i} className="flex gap-2.5 rounded-lg bg-surface-2 px-3 py-2">
              <span
                className="h-fit min-w-14 rounded-md px-1.5 py-0.5 text-center font-mono text-[12px] font-semibold tabular-nums"
                style={
                  (l.score.type === "mate" ? l.score.value > 0 : l.score.value >= 0)
                    ? { background: "var(--eval-white)", color: "#2a2e34" }
                    : { background: "var(--eval-black)", color: "#eef0f2" }
                }
              >
                {formatScore(l.score)}
              </span>
              <span className="min-w-0 text-[13px] leading-relaxed text-muted">{lineToSan(fen, l.pv)}</span>
            </div>
          ))
        ) : null}
        {running && !gameOver && (
          <div className="space-y-1.5" aria-label="Analysing">
            {(result ? [] : Array.from({ length: lines })).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-surface-2" />
            ))}
            <p className="text-[12px] text-faint">Stockfish is thinking (depth {depth})…</p>
          </div>
        )}
      </div>
    </div>
  );
}
