"use client";

import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { memo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Color, Label } from "@/lib/analysis/types";
import { squareXY, type PieceType, type TrackedPiece } from "@/lib/board/pieces";
import { LabelBadge } from "@/components/review/LabelBadge";
import { useBoardPrefs } from "@/lib/boardPrefs";
import { ArrowPath, type BoardArrow } from "./Arrow";

const FILES = "abcdefgh";

const pieceSrc = (color: Color, type: PieceType) => `/pieces/cburnett/${color}${type.toUpperCase()}.svg`;

/** Lets the user move pieces. The parent decides what is legal. */
export interface BoardInput {
  /** Can the piece on this square be picked up? */
  canMove: (square: string) => boolean;
  /** Squares the piece on `square` may go to. */
  targets: (square: string) => string[];
  onMove: (from: string, to: string) => void;
}

export interface BoardProps {
  pieces: TrackedPiece[];
  flipped?: boolean;
  lastMove?: { from: string; to: string } | null;
  badge?: { square: string; label: Label; key: string } | null;
  arrows?: BoardArrow[];
  check?: string | null;
  /** Turn off sliding (e.g. when holding an arrow key down). */
  animate?: boolean;
  input?: BoardInput | null;
  /** Coloured square tints, e.g. a hint or a wrong move. */
  marks?: { square: string; color: string }[];
  /** Shows a piece picker on this square. */
  promotion?: { square: string; color: Color; onPick: (p: PieceType) => void; onCancel: () => void } | null;
  /** Show the real 3D board (three.js) instead of the flat one. */
  view3d?: boolean;
  /** Called on any right-click, e.g. to cancel a pre-move. */
  onRightClick?: () => void;
}

// Right-click colours: plain = orange arrows / red squares; Shift = green, Alt = blue, Ctrl = yellow
const DRAW_COLORS = {
  plain: { arrow: "rgb(255 170 0 / 0.85)", square: "rgb(235 97 80 / 0.8)" },
  shift: { arrow: "rgb(120 190 60 / 0.85)", square: "rgb(120 190 60 / 0.75)" },
  alt: { arrow: "rgb(70 150 230 / 0.85)", square: "rgb(70 150 230 / 0.75)" },
  ctrl: { arrow: "rgb(240 200 40 / 0.85)", square: "rgb(240 200 40 / 0.75)" },
};
const drawColor = (e: { shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean }) =>
  DRAW_COLORS[e.shiftKey ? "shift" : e.altKey ? "alt" : e.ctrlKey || e.metaKey ? "ctrl" : "plain"];

// Only downloaded when someone turns 3D on
const Board3D = dynamic(() => import("./Board3D").then((m) => m.Board3D), {
  ssr: false,
  loading: () => <div className="skeleton aspect-square w-full rounded-[6px]" />,
});

/** The chessboard: flat by default, or the 3D one. */
export const Board = memo(function Board({ view3d, ...props }: BoardProps) {
  return view3d ? <Board3D {...props} fallback={<FlatBoard {...props} />} /> : <FlatBoard {...props} />;
});

/** The flat chessboard. Pieces have stable ids and slide with a CSS transform. */
const FlatBoard = memo(function FlatBoard({
  pieces,
  flipped = false,
  lastMove,
  badge,
  arrows = [],
  check,
  animate = true,
  input,
  marks = [],
  promotion,
  onRightClick,
}: BoardProps) {
  const pos = (sq: string) => squareXY(sq, flipped);
  const prefs = useBoardPrefs();
  const [selected, setSelected] = useState<string | null>(null);
  // Your own right-click drawings; they belong to one position and vanish when it changes
  const [drawn, setDrawn] = useState<{ for: TrackedPiece[]; arrows: BoardArrow[]; squares: { square: string; color: string }[] }>({
    for: pieces,
    arrows: [],
    squares: [],
  });
  const mine = drawn.for === pieces ? drawn : { arrows: [], squares: [] };
  const rightFrom = useRef<string | null>(null);
  const [drag, setDrag] = useState<{ from: string; piece: TrackedPiece } | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const downAt = useRef<string | null>(null);

  const targets = input && selected ? input.targets(selected) : [];
  const occupied = new Set(pieces.map((p) => p.square));

  // Works on tilted boards too: ask the browser which square is under the pointer
  const squareAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y)?.closest("[data-square]") as HTMLElement | null)?.dataset.square ?? null;

  const moveGhost = (x: number, y: number) => {
    const g = ghost.current;
    const r = root.current?.getBoundingClientRect();
    if (!g || !r) return;
    const size = r.width / 8;
    g.style.transform = `translate(${x - r.left - size / 2}px, ${y - r.top - size / 2}px) scale(1.12)`;
  };

  const onDown = (e: ReactPointerEvent) => {
    if (e.button === 2) {
      onRightClick?.();
      setSelected(null);
      if (prefs.drawing) rightFrom.current = squareAt(e.clientX, e.clientY);
      return;
    }
    if (e.button !== 0) return;
    // A normal click wipes your drawings, like on other chess sites
    if (mine.arrows.length || mine.squares.length) setDrawn({ for: pieces, arrows: [], squares: [] });
    if (!input || promotion) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    downAt.current = sq;
    // Second click on a target square: move there
    if (selected && targets.includes(sq)) {
      input.onMove(selected, sq);
      setSelected(null);
      downAt.current = null;
      return;
    }
    if (input.canMove(sq)) {
      const piece = pieces.find((p) => p.square === sq)!;
      setSelected(sq);
      setDrag({ from: sq, piece });
      (e.target as Element).setPointerCapture?.(e.pointerId);
      requestAnimationFrame(() => moveGhost(e.clientX, e.clientY));
    } else setSelected(null);
  };

  const onMovePointer = (e: ReactPointerEvent) => {
    if (drag) moveGhost(e.clientX, e.clientY);
  };

  const onUp = (e: ReactPointerEvent) => {
    if (e.button === 2) {
      const from = rightFrom.current;
      rightFrom.current = null;
      const to = squareAt(e.clientX, e.clientY);
      if (!from || !to) return;
      const c = drawColor(e);
      // Same square: highlight it; another square: an arrow. Drawing the same thing again removes it.
      setDrawn((d) => {
        const m = d.for === pieces ? d : { arrows: [], squares: [] };
        if (from === to) {
          const had = m.squares.some((s) => s.square === to && s.color === c.square);
          const rest = m.squares.filter((s) => s.square !== to);
          return { for: pieces, arrows: m.arrows, squares: had ? rest : [...rest, { square: to, color: c.square }] };
        }
        const had = m.arrows.some((a) => a.from === from && a.to === to && a.color === c.arrow);
        const rest = m.arrows.filter((a) => !(a.from === from && a.to === to));
        return { for: pieces, squares: m.squares, arrows: had ? rest : [...rest, { from, to, color: c.arrow }] };
      });
      return;
    }
    if (!drag || !input) return;
    const to = squareAt(e.clientX, e.clientY);
    setDrag(null);
    if (to && to !== drag.from && input.targets(drag.from).includes(to)) {
      input.onMove(drag.from, to);
      setSelected(null);
    }
    // Dropped back where it started: keep it selected for click-to-move
  };

  return (
    <div
      ref={root}
      className={`relative aspect-square w-full touch-none select-none overflow-hidden rounded-[6px] ${animate ? "" : "no-anim"} ${
        input ? "cursor-pointer" : ""
      }`}
      style={{ containerType: "inline-size" }}
      role="img"
      aria-label="Chessboard"
      onPointerDown={onDown}
      onPointerMove={onMovePointer}
      onPointerUp={onUp}
      onPointerCancel={() => setDrag(null)}
      onContextMenu={(e) => e.preventDefault()}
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
            <div
              key={i}
              data-square={`${FILES[file]}${rank}`}
              className="relative"
              style={{ background: light ? "var(--sq-light)" : "var(--sq-dark)" }}
            >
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

      {/* Square tints: last move, selection, marks, check */}
      <div className="pointer-events-none absolute inset-0">
        {lastMove &&
          [lastMove.from, lastMove.to].map((sq) => (
            <Tint key={`lm-${sq}`} xy={pos(sq)} background="var(--sq-highlight)" />
          ))}
        {selected && <Tint xy={pos(selected)} background="rgb(236 196 86 / 0.7)" />}
        {marks.map((m) => (
          <Tint key={`mk-${m.square}`} xy={pos(m.square)} background={m.color} />
        ))}
        {mine.squares.map((m) => (
          <Tint key={`dr-${m.square}`} xy={pos(m.square)} background={m.color} />
        ))}
        {check && (
          <Tint
            xy={pos(check)}
            background="radial-gradient(circle, rgb(230 60 60 / 0.85) 0%, rgb(230 60 60 / 0.35) 45%, transparent 72%)"
          />
        )}
      </div>

      {/* Pieces */}
      <AnimatePresence initial={false}>
        {pieces.map((p) => {
          const { x, y } = pos(p.square);
          return (
            <motion.div
              key={p.id}
              className="piece pointer-events-none absolute left-0 top-0 h-[12.5%] w-[12.5%]"
              style={{ transform: `translate(${x * 100}%, ${y * 100}%)`, opacity: drag?.piece.id === p.id ? 0.35 : 1 }}
              exit={{ opacity: 0, transition: { duration: 0.12, delay: 0.06 } }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pieceSrc(p.color, p.type)} alt="" draggable={false} className="h-full w-full" />
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Legal move dots (rings on captures) */}
      <div className="pointer-events-none absolute inset-0">
        {(prefs.legalDots ? targets : []).map((sq) => {
          const { x, y } = pos(sq);
          const capture = occupied.has(sq);
          return (
            <div
              key={`t-${sq}`}
              className="absolute grid h-[12.5%] w-[12.5%] place-items-center"
              style={{ transform: `translate(${x * 100}%, ${y * 100}%)` }}
            >
              <span
                className={capture ? "h-full w-full rounded-full" : "h-[30%] w-[30%] rounded-full"}
                style={
                  capture
                    ? { boxShadow: "inset 0 0 0 0.9cqw rgb(20 30 22 / 0.32)" }
                    : { background: "rgb(20 30 22 / 0.28)" }
                }
              />
            </div>
          );
        })}
      </div>

      {/* Arrows */}
      <svg viewBox="0 0 8 8" className="pointer-events-none absolute inset-0 h-full w-full">
        {[...arrows, ...mine.arrows].map((a) => (
          <ArrowPath key={`${a.from}${a.to}${a.color}`} arrow={a} flipped={flipped} />
        ))}
      </svg>

      {/* The piece being dragged follows the pointer */}
      {drag && (
        <div ref={ghost} className="pointer-events-none absolute left-0 top-0 z-20 h-[12.5%] w-[12.5%]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pieceSrc(drag.piece.color, drag.piece.type)}
            alt=""
            draggable={false}
            className="h-full w-full drop-shadow-[0_8px_10px_rgb(0_0_0/0.45)]"
          />
        </div>
      )}

      {/* Move label badge, top-right corner of the destination square */}
      <AnimatePresence>
        {badge && (
          <motion.div
            key={badge.key}
            className="pointer-events-none absolute left-0 top-0 z-10 h-[12.5%] w-[12.5%]"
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

      {/* Promotion picker: a column of pieces over the promotion square */}
      {promotion && (
        <div className="absolute inset-0 z-30 bg-black/45" onPointerDown={(e) => (e.stopPropagation(), promotion.onCancel())}>
          {(["q", "n", "r", "b"] as PieceType[]).map((t, i) => {
            const { x, y } = pos(promotion.square);
            const dir = y === 0 ? 1 : -1;
            return (
              <button
                key={t}
                aria-label={`Promote to ${{ q: "queen", n: "knight", r: "rook", b: "bishop" }[t as "q"]}`}
                className="absolute h-[12.5%] w-[12.5%] rounded-full bg-surface-3/95 shadow-lg ring-1 ring-line-strong transition-transform duration-150 hover:scale-105"
                style={{ transform: `translate(${x * 100}%, ${(y + dir * i) * 100}%)` }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  promotion.onPick(t);
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pieceSrc(promotion.color, t)} alt="" className="h-full w-full p-[6%]" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

function Tint({ xy, background }: { xy: { x: number; y: number }; background: string }) {
  return (
    <div
      className="absolute h-[12.5%] w-[12.5%]"
      style={{ transform: `translate(${xy.x * 100}%, ${xy.y * 100}%)`, background }}
    />
  );
}
