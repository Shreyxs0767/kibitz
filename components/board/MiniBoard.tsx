"use client";

import { memo, useMemo } from "react";
import { trackPieces } from "@/lib/board/pieces";
import { Board } from "./Board";

/** A small, still board for cards and lists. */
export const MiniBoard = memo(function MiniBoard({
  fen,
  flipped = false,
  lastMove,
  className = "",
}: {
  fen: string;
  flipped?: boolean;
  lastMove?: { from: string; to: string } | null;
  className?: string;
}) {
  const pieces = useMemo(() => {
    try {
      return trackPieces(fen, [])[0];
    } catch {
      return [];
    }
  }, [fen]);
  return (
    <div
      className={`rounded-[10px] p-[3px] shadow-[0_18px_36px_-18px_rgb(0_0_0/0.8)] ${className}`}
      style={{ background: "var(--board-frame)" }}
    >
      <Board pieces={pieces} flipped={flipped} lastMove={lastMove} animate={false} />
    </div>
  );
});
