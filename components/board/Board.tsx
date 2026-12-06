"use client";

import { AnimatePresence, motion } from "motion/react";
import { memo } from "react";
import type { Label } from "@/lib/analysis/types";
import { squareXY, type TrackedPiece } from "@/lib/board/pieces";
import { LabelBadge } from "@/components/review/LabelBadge";
import { ArrowPath, type BoardArrow } from "./Arrow";

const FILES = "abcdefgh";

export interface BoardProps {
  pieces: TrackedPiece[];
  flipped?: boolean;
  lastMove?: { from: string; to: string } | null;
  badge?: { square: string; label: Label; key: string } | null;
  arrows?: BoardArrow[];
  check?: string | null;
  /** Turn off sliding (e.g. when holding an arrow key down). */
  animate?: boolean;
}

/** The chessboard. Pieces have stable ids and slide with a CSS transform. */
export const Board = memo(function Board({
  pieces,
  flipped = false,
  lastMove,
  badge,
  arrows = [],
  check,
  animate = true,
}: BoardProps) {
  const pos = (sq: string) => squareXY(sq, flipped);

  return (
    <div
      className={`relative aspect-square w-full select-none overflow-hidden rounded-[6px] ${animate ? "" : "no-anim"}`}
      style={{ containerType: "inline-size" }}
      role="img"
      aria-label="Chessboard"
    >
      {/* Squares */}
      <div className="absolute inset-0 grid grid-cols-8 grid-rows-8">
        {Array.from({ length: 64 }, (_, i) => {
          const x = i % 8;
          const y = Math.floor(i / 8);
          const file = flipped ? 7 - x : x;
          const rank = flipped ? y + 1 : 8 - y;
          const light = (file + rank) % 2 === 1;
          return (
            <div key={i} className="relative" style={{ background: light ? "var(--sq-light)" : "var(--sq-dark)" }}>
              {x === 0 && (
                <span
                  className="absolute left-[4%] top-[3%] font-semibold leading-none"
                  style={{ fontSize: "2.1cqw", color: light ? "var(--sq-dark)" : "var(--sq-light)" }}
                >
                  {rank}
                </span>
              )}
              {y === 7 && (
                <span
                  className="absolute bottom-[3%] right-[6%] font-semibold leading-none"
                  style={{ fontSize: "2.1cqw", color: light ? "var(--sq-dark)" : "var(--sq-light)" }}
                >
                  {FILES[file]}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Last move + check highlights */}
      {lastMove &&
        [lastMove.from, lastMove.to].map((sq) => {
          const { x, y } = pos(sq);
          return (
            <div
              key={sq}
              className="absolute h-[12.5%] w-[12.5%]"
              style={{ transform: `translate(${x * 100}%, ${y * 100}%)`, background: "var(--sq-highlight)" }}
            />
          );
        })}
      {check && (
        <div
          className="absolute h-[12.5%] w-[12.5%]"
          style={{
            transform: `translate(${pos(check).x * 100}%, ${pos(check).y * 100}%)`,
            background: "radial-gradient(circle, rgb(230 60 60 / 0.85) 0%, rgb(230 60 60 / 0.35) 45%, transparent 72%)",
          }}
        />
      )}

      {/* Pieces */}
      <AnimatePresence initial={false}>
        {pieces.map((p) => {
          const { x, y } = pos(p.square);
          return (
            <motion.div
              key={p.id}
              className="piece absolute left-0 top-0 h-[12.5%] w-[12.5%]"
              style={{ transform: `translate(${x * 100}%, ${y * 100}%)` }}
              exit={{ opacity: 0, transition: { duration: 0.12, delay: 0.06 } }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/pieces/cburnett/${p.color}${p.type.toUpperCase()}.svg`}
                alt=""
                draggable={false}
                className="h-full w-full"
              />
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Arrows */}
      <svg viewBox="0 0 8 8" className="pointer-events-none absolute inset-0 h-full w-full">
        {arrows.map((a) => (
          <ArrowPath key={`${a.from}${a.to}${a.color}`} arrow={a} flipped={flipped} />
        ))}
      </svg>

      {/* Move label badge, top-right corner of the destination square */}
      <AnimatePresence>
        {badge && (
          <motion.div
            key={badge.key}
            className="pointer-events-none absolute left-0 top-0 h-[12.5%] w-[12.5%]"
            style={{ transform: `translate(${pos(badge.square).x * 100}%, ${pos(badge.square).y * 100}%)` }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ duration: 0.14, delay: animate ? 0.12 : 0 }}
          >
            <motion.div
              className="absolute h-[46%] w-[46%]"
              // Sits over the corner, but stays inside the board on the top row / right file
              style={{
                right: pos(badge.square).x === 7 ? "3%" : "-14%",
                top: pos(badge.square).y === 0 ? "3%" : "-14%",
              }}
              initial={{ scale: 0.85 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", duration: 0.3, bounce: 0.3, delay: animate ? 0.12 : 0 }}
            >
              <LabelBadge label={badge.label} fluid />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
