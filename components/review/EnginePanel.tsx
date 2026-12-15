"use client";

import { Chess } from "chess.js";
import type { EngineLine, Label, PositionAnalysis, Score } from "@/lib/analysis/types";
import { formatScore } from "@/lib/analysis/winPercent";
import { playUci } from "@/lib/analysis/material";
import { play } from "@/lib/sound";

export const DEPTH_OPTIONS = [12, 16, 20, 24];
export const LINE_OPTIONS = [1, 2, 3];

/** An engine line as moves you can click: each with its move number ("12.", "12…") where one belongs. */
function lineMoves(fen: string, pv: string[], max = 10) {
  const chess = new Chess(fen);
  const out: { num: string | null; san: string }[] = [];
  for (const uci of pv.slice(0, max)) {
    try {
      const fullmove = chess.moveNumber();
      const white = chess.turn() === "w";
      const m = playUci(chess, uci);
      out.push({ num: white ? `${fullmove}.` : out.length === 0 ? `${fullmove}…` : null, san: m.san });
    } catch {
      break;
    }
  }
  return out;
}

const whiteAhead = (s: Score) => (s.type === "mate" ? s.value > 0 : s.value >= 0);

/** The score pill: light when White is better, dark when Black is. */
function ScorePill({ score }: { score: Score }) {
  return (
    <span
      className="w-[4.25rem] shrink-0 rounded-lg py-1 text-center font-mono text-[14px] font-semibold tabular-nums"
      style={whiteAhead(score) ? { background: "var(--eval-white)", color: "#2a2e34" } : { background: "var(--eval-black)", color: "#eef0f2", boxShadow: "inset 0 0 0 1px var(--line-strong)" }}
    >
      {formatScore(score)}
    </span>
  );
}

/**
 * The engine's three best moves in a position, big and always on screen, with the move that was
 * actually played underneath for comparison. Tap any move in a line to play the line up to it.
 */
export function TopMoves({
  fen,
  result,
  running,
  played,
  onPick,
  onPlayed,
}: {
  fen: string;
  result: PositionAnalysis | null;
  running: boolean;
  /** The move played in the game from this position, with its label and the score after it. */
  played?: { uci: string; san: string; label: Label; score?: Score; badge: React.ReactNode } | null;
  /** Play the first `ucis` of a line from `fen`. */
  onPick: (ucis: string[]) => void;
  onPlayed?: () => void;
}) {
  const lines: EngineLine[] = result?.fen === fen ? result.lines.slice(0, 3) : [];
  // When the game move is one of the lines, show that line's score so the two never disagree
  const playedScore = (played && lines.find((l) => l.pv[0] === played.uci)?.score) ?? played?.score;
  return (
    <section aria-label="Best moves" className="space-y-1.5">
      {lines.map((l, i) => {
        const moves = lineMoves(fen, l.pv, 8);
        return (
          <div key={i} className="flex items-center gap-2.5 rounded-xl bg-surface-2 px-2.5 py-2">
            <ScorePill score={l.score} />
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-0.5 font-mono text-[15px] leading-snug">
              {moves.map((m, k) => (
                <button
                  key={k}
                  onClick={() => (play("click"), onPick(l.pv.slice(0, k + 1)))}
                  className={`shrink-0 rounded-md px-1 py-0.5 transition-colors duration-100 hover:bg-surface-3 ${k === 0 ? "font-semibold text-text" : "text-muted hover:text-text"}`}
                  title={k === 0 ? "Play this move on the board" : "Play the line up to here"}
                >
                  {m.num && <span className="mr-1 text-faint">{m.num}</span>}
                  {m.san}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {lines.length === 0 &&
        (running ? (
          Array.from({ length: 3 }, (_, i) => <div key={i} className="h-[46px] animate-pulse rounded-xl bg-surface-2" />)
        ) : (
          <p className="px-1 text-[14px] text-muted">The game is over in this position.</p>
        ))}
      {played && (
        <button
          onClick={onPlayed}
          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors duration-100 hover:brightness-110"
          style={{ background: `color-mix(in srgb, var(--l-${played.label}) 16%, var(--surface-2))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, var(--l-${played.label}) 40%, transparent)` }}
        >
          {playedScore ? <ScorePill score={playedScore} /> : <span className="w-[4.25rem] shrink-0" />}
          <span className="flex min-w-0 items-center gap-2 text-[15px]">
            {played.badge}
            <span className="font-mono font-semibold">{played.san}</span>
            <span className="truncate text-[13px] text-muted">played in the game</span>
          </span>
        </button>
      )}
    </section>
  );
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
  depth,
  lines,
  onDepth,
  onLines,
  threats,
  onThreats,
  threat,
}: {
  depth: number;
  lines: number;
  onDepth: (d: number) => void;
  onLines: (n: number) => void;
  threats: boolean;
  onThreats: (v: boolean) => void;
  threat: { san: string } | null;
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

    </div>
  );
}
