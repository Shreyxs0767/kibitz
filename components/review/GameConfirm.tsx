"use client";

import { ArrowLeft, ArrowRight, CheckCircle } from "@phosphor-icons/react";
import type { GameFacts } from "@/lib/import/pgnCheck";

/** "Game detected": shows what Kibitz read from the PGN, so you can confirm it before Stockfish starts. */
export function GameConfirm({ facts, onAnalyze, onBack }: { facts: GameFacts; onAnalyze: () => void; onBack: () => void }) {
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
        <Player name={facts.white} elo={facts.whiteElo} side="White" />
        <span className="text-[12px] font-semibold text-faint">VS</span>
        <Player name={facts.black} elo={facts.blackElo} side="Black" />
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-surface-2 px-3 py-2.5">
            <dt className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-faint">{k}</dt>
            <dd className="mt-0.5 truncate font-mono text-[15px] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onAnalyze} className="btn btn-gold h-12 flex-1 px-5 text-[15px]" autoFocus>
          Analyze this game <ArrowRight size={17} weight="bold" />
        </button>
        <button type="button" onClick={onBack} className="btn btn-ghost h-12 px-4 text-[14px]">
          <ArrowLeft size={15} weight="bold" /> Change game
        </button>
      </div>
    </div>
  );
}

function Player({ name, elo, side }: { name: string; elo?: string; side: "White" | "Black" }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-surface-2 p-2.5">
      <span
        aria-hidden
        className={`h-8 w-8 shrink-0 rounded-[10px] ${side === "White" ? "bg-[#ece8df]" : "bg-[#2a2e33] ring-1 ring-line-strong"}`}
      />
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-semibold">{name}</span>
        <span className="block text-[12px] text-faint">
          {side} pieces{elo ? ` · ${elo}` : ""}
        </span>
      </span>
    </div>
  );
}
