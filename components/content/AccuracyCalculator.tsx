"use client";

import { useState } from "react";
import { moveAccuracy } from "@/lib/analysis/accuracy";
import { cpToWinPercent } from "@/lib/analysis/winPercent";

/** Move accuracy from the evaluation before and after a move, with the same formula Kibitz reviews use. */
export function AccuracyCalculator() {
  const [best, setBest] = useState("1.0");
  const [played, setPlayed] = useState("-0.5");
  const [side, setSide] = useState<"w" | "b">("w");

  const toWin = (v: string) => {
    const pawns = Number(v);
    if (v.trim() === "" || !Number.isFinite(pawns)) return null;
    const white = cpToWinPercent(pawns * 100);
    return side === "w" ? white : 100 - white;
  };
  const before = toWin(best);
  const after = toWin(played);
  const acc = before !== null && after !== null ? moveAccuracy(before, after) : null;
  const loss = before !== null && after !== null ? Math.max(0, before - after) : null;
  const verdict = loss === null ? "—" : loss < 0.6 ? "Best" : loss <= 2 ? "Excellent" : loss <= 5 ? "Good" : loss <= 10 ? "Inaccuracy" : loss <= 20 ? "Mistake" : "Blunder";

  const field =
    "h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 font-mono text-[16px] outline-none focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)]";
  return (
    <div className="glass my-10 rounded-[26px] p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className="text-[13px] font-semibold">Eval with the best move</span>
          <input className={`${field} mt-1.5`} inputMode="decimal" value={best} onChange={(e) => setBest(e.target.value)} aria-describedby="eval-help" />
        </label>
        <label className="block">
          <span className="text-[13px] font-semibold">Eval after your move</span>
          <input className={`${field} mt-1.5`} inputMode="decimal" value={played} onChange={(e) => setPlayed(e.target.value)} aria-describedby="eval-help" />
        </label>
        <label className="block">
          <span className="text-[13px] font-semibold">You played</span>
          <select className={`${field} mt-1.5 font-sans`} value={side} onChange={(e) => setSide(e.target.value as "w" | "b")}>
            <option value="w">White</option>
            <option value="b">Black</option>
          </select>
        </label>
      </div>
      <p id="eval-help" className="mt-2 text-[12.5px] text-faint">
        Evaluations in pawns from White&apos;s side, as engines show them: +1.0 means White is a pawn better.
      </p>

      <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3" aria-live="polite">
        {(
          [
            ["Winning chance", before !== null && after !== null ? `${before.toFixed(0)}% → ${after.toFixed(0)}%` : "—"],
            ["Move accuracy", acc !== null ? acc.toFixed(1) : "—"],
            ["Verdict", verdict],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-surface-2 px-3 py-3">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-faint">{k}</p>
            <p className="mt-1 font-mono text-[18px] font-semibold">{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
