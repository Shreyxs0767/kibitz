"use client";

import { ArrowsDownUp, CaretDoubleLeft, CaretDoubleRight, CaretLeft, CaretRight, Pause, Play } from "@phosphor-icons/react";

function Btn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="pressable grid h-11 flex-1 place-items-center rounded-xl text-muted hover:bg-surface-3 hover:text-text disabled:pointer-events-none disabled:opacity-25"
    >
      {children}
    </button>
  );
}

/** Playback bar: a single raised pill with the play button as its centrepiece. */
export function Controls({
  ply,
  last,
  playing,
  onGo,
  onPlay,
  onFlip,
  children,
}: {
  ply: number;
  last: number;
  playing: boolean;
  onGo: (ply: number) => void;
  onPlay: () => void;
  onFlip: () => void;
  /** Extra buttons after Flip. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-1 rounded-[20px] border border-line bg-surface-2 p-1.5 shadow-[inset_0_1px_0_var(--highlight),0_12px_28px_-16px_rgb(0_0_0/0.8)]">
      <Btn label="First move (Home)" onClick={() => onGo(0)} disabled={ply === 0}>
        <CaretDoubleLeft size={18} weight="bold" />
      </Btn>
      <Btn label="Previous move (←)" onClick={() => onGo(ply - 1)} disabled={ply === 0}>
        <CaretLeft size={20} weight="bold" />
      </Btn>
      <button
        onClick={onPlay}
        aria-label={playing ? "Pause (Space)" : "Play (Space)"}
        title={playing ? "Pause (Space)" : "Play (Space)"}
        className="btn btn-gold h-11 w-14 shrink-0"
      >
        {playing ? <Pause size={20} weight="fill" /> : <Play size={20} weight="fill" />}
      </button>
      <Btn label="Next move (→)" onClick={() => onGo(ply + 1)} disabled={ply === last}>
        <CaretRight size={20} weight="bold" />
      </Btn>
      <Btn label="Last move (End)" onClick={() => onGo(last)} disabled={ply === last}>
        <CaretDoubleRight size={18} weight="bold" />
      </Btn>
      <span className="mx-0.5 h-6 w-px bg-line-strong" aria-hidden />
      <Btn label="Flip board (F)" onClick={onFlip}>
        <ArrowsDownUp size={18} weight="bold" />
      </Btn>
      {children}
    </div>
  );
}
