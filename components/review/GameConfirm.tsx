"use client";

import { ArrowLeft, ArrowRight, CheckCircle } from "@phosphor-icons/react";
import { useState } from "react";
import type { Color } from "@/lib/analysis/types";
import type { GameFacts } from "@/lib/import/pgnCheck";
import { useProfile } from "@/lib/profile";

/** "Game detected": shows what Kibitz read from the PGN, so you can confirm it before Stockfish starts. */
export function GameConfirm({ facts, onAnalyze, onBack }: { facts: GameFacts; onAnalyze: (side: Color | null) => void; onBack: () => void }) {
  // Which side you played: your mistakes become puzzles and count on your weakness dashboard
  const profile = useProfile();
  const names = [profile.chesscom, profile.lichess, profile.displayName].filter(Boolean).map((n) => n!.toLowerCase());
  const [me, setMe] = useState<Color | null>(() =>
    names.includes(facts.white.toLowerCase()) ? "w" : names.includes(facts.black.toLowerCase()) ? "b" : null,
  );
  const stats: [string, string][] = [
    ["Moves", String(facts.moves)],
    ["Time control", facts.timeControl ?? "—"],
    ["Result", facts.result],
    ["Date", facts.date ?? "—"],
  ];
  return (
    <div className="rise-in space-y-4" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <p className="font-serif text-[22px] font-medium leading-tight">Game detected</p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--l-best)_14%,transparent)] px-2.5 py-1 text-[12.5px] font-semibold text-[var(--l-best)]">
          <CheckCircle size={15} weight="fill" /> Valid PGN
        </span>
      </div>
      {facts.event && <p className="-mt-2 truncate text-[13px] text-faint">{facts.event}</p>}

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Player name={facts.white} elo={facts.whiteElo} side="White" me={me === "w"} onPick={() => setMe(me === "w" ? null : "w")} />
        <span className="text-[12px] font-semibold text-faint">VS</span>
        <Player name={facts.black} elo={facts.blackElo} side="Black" me={me === "b"} onPick={() => setMe(me === "b" ? null : "b")} />
      </div>
      <p className="-mt-1 text-[12.5px] text-faint">
        {me ? "Your mistakes will be saved as puzzles and added to your weakness dashboard." : "Tap the side you played to track your weaknesses."}
      </p>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-surface-2 px-3 py-2.5">
            <dt className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-faint">{k}</dt>
            <dd className="mt-0.5 truncate font-mono text-[15px] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onAnalyze(me)} className="btn btn-gold h-12 flex-1 px-5 text-[15px]" autoFocus>
          Analyze this game <ArrowRight size={17} weight="bold" />
        </button>
        <button type="button" onClick={onBack} className="btn btn-ghost h-12 px-4 text-[14px]">
          <ArrowLeft size={15} weight="bold" /> Change game
        </button>
      </div>
    </div>
  );
}

function Player({ name, elo, side, me, onPick }: { name: string; elo?: string; side: "White" | "Black"; me: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={me}
      className={`pressable flex min-w-0 items-center gap-2.5 rounded-2xl p-2.5 text-left transition-colors duration-150 ${me ? "bg-accent-soft ring-1 ring-accent" : "bg-surface-2 hover:bg-surface-3"}`}
    >
      <span
        aria-hidden
        className={`h-8 w-8 shrink-0 rounded-[10px] ${side === "White" ? "bg-[#ece8df]" : "bg-[#2a2e33] ring-1 ring-line-strong"}`}
      />
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-semibold">{name}</span>
        <span className="block text-[12px] text-faint">
          {me ? "You" : `${side} pieces`}
          {elo ? ` · ${elo}` : ""}
        </span>
      </span>
    </button>
  );
}
