"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Board } from "@/components/board/Board";
import type { Label } from "@/lib/analysis/types";
import { LABEL_NAMES } from "@/lib/analysis/types";
import { trackPieces } from "@/lib/board/pieces";
import { parsePgn } from "@/lib/game/parse";
import { OPERA_GAME } from "@/lib/game/samples";
import { labelColor, LabelBadge } from "./LabelBadge";
import { moodFor, Coach } from "./Coach";

// Labels Kibitz gives the Opera Game at Standard depth (shown on the demo)
const DEMO_LABELS: Record<number, Label> = {
  12: "mistake",
  18: "inaccuracy",
  19: "brilliant",
  20: "inaccuracy",
  21: "best",
  27: "great",
  31: "brilliant",
  33: "best",
};

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const getReduced = () => window.matchMedia(REDUCED).matches;

/** A small board that plays through a famous game on a loop, with labels popping in. */
export function DemoBoard({ bare = false }: { bare?: boolean } = {}) {
  const game = useMemo(() => parsePgn(OPERA_GAME), []);
  const frames = useMemo(() => trackPieces(game.startFen, game.moves.map((m) => m.uci)), [game]);
  const [tick, setTick] = useState(0);
  const reduced = useSyncExternalStore(subscribeReduced, getReduced, () => false);

  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setTick((p) => (p >= game.moves.length ? 0 : p + 1)), 1000);
    return () => clearInterval(t);
  }, [game, reduced]);

  // With reduced motion, hold still on the brilliant queen sacrifice
  const ply = reduced ? 19 : tick;

  const move = ply > 0 ? game.moves[ply - 1] : null;
  const label = DEMO_LABELS[ply] ?? null;

  return (
    <div className="relative">
      <div className={bare ? "overflow-hidden rounded-lg" : "rounded-[14px] p-[5px]"} style={bare ? undefined : { background: "var(--board-frame)" }}>
        <Board
          pieces={frames[ply]}
          lastMove={move ? { from: move.from, to: move.to } : null}
          badge={label && move ? { square: move.to, label, key: String(ply) } : null}
        />
      </div>
      {/* Kibby's caption floats over the corner (not in the bare product view) */}
      <div className={bare ? "hidden" : "absolute -bottom-6 -left-4 flex items-end gap-2 sm:-left-8"}>
        <Coach mood={moodFor(label)} size={52} />
        <div className="mb-2 rounded-2xl rounded-bl-md border border-line bg-surface px-3 py-2">
          {label && move ? (
            <p key={ply} className="flex animate-[coach-in_160ms_var(--ease-out)] items-center gap-2 text-[13px] font-semibold">
              <LabelBadge label={label} size={18} />
              <span>
                {Math.floor(move.ply / 2) + 1}
                {move.color === "w" ? "." : "…"}
                {move.san}
              </span>
              <span style={{ color: labelColor(label) }}>{LABEL_NAMES[label]}</span>
            </p>
          ) : (
            <p className="text-[13px] text-muted">Morphy vs. the Duke, 1858</p>
          )}
        </div>
      </div>
    </div>
  );
}
