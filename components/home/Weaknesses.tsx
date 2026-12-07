"use client";

import { ArrowRight, Lightning, Target } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Coach } from "@/components/review/Coach";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import type { Phase } from "@/lib/analysis/types";
import { summarizeInsights, WEAKNESSES } from "@/lib/analysis/weakness";
import { analyseRecent, gamesToAnalyse, type BatchProgress, type RecentGame } from "@/lib/engine/batch";
import { AnalysisCancelled } from "@/lib/engine/engine";
import { useInsights } from "@/lib/profile";

const WINDOWS = [10, 50, 100] as const;
const PHASES: [Phase, string][] = [
  ["opening", "Opening"],
  ["middlegame", "Middlegame"],
  ["endgame", "Endgame"],
];

/** Your most common mistakes over your last 10, 50 or 100 reviewed games, with Kibby's advice and puzzles to fix them. */
/** Fetches up to `want` of your games from your linked accounts, newest first. */
export type FetchMine = (want: number, signal: AbortSignal) => Promise<RecentGame[]>;

export function Weaknesses({ recent = [], fetchMore }: { recent?: RecentGame[]; fetchMore?: FetchMine }) {
  const all = useInsights();
  const [n, setN] = useState<(typeof WINDOWS)[number]>(10);
  const s = useMemo(() => summarizeInsights(all, n), [all, n]);

  if (!all.length)
    return (
      <SpotlightCard className="p-6">
        <div className="flex items-start gap-4">
          <Coach mood="thinking" size={56} />
          <div>
            <h2 className="font-serif text-[24px] font-medium tracking-tight">Your weaknesses</h2>
            <p className="mt-1.5 max-w-[56ch] text-[14.5px] leading-relaxed text-muted">
              Review a game and tap the side you played. I&apos;ll keep track of what keeps costing you games, like hanging pieces, missed forks or shaky
              endgames, and point you to the puzzles that fix it.
            </p>
            {!recent.length && (
              <Link href="/review" className="btn btn-gold mt-4 inline-flex h-11 px-5 text-[14px]">
                Review a game <ArrowRight size={15} weight="bold" />
              </Link>
            )}
          </div>
        </div>
        {/* Second child in both layouts, so the run survives the switch to the filled card when the first game lands */}
        <AnalyzeRecent recent={recent} target={10} have={0} fetchMore={fetchMore} />
      </SpotlightCard>
    );

  const top = s.weaknesses[0];
  const max = top?.count ?? 1;
  // Kibby's advice leads with a habit (hanging pieces, forks…) over a game phase: it's easier to act on
  const PHASE_IDS: string[] = ["opening", "middlegame", "endgame"];
  const advice = s.weaknesses.find((w) => !PHASE_IDS.includes(w.id)) ?? top;
  const weakest = PHASES.filter(([p]) => s.phase[p] !== null).sort((a, b) => s.phase[a[0]]! - s.phase[b[0]]!)[0];
  const games = s.games === 1 ? "game" : `${s.games} games`;

  return (
    <SpotlightCard className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FeatureIcon icon={Target} tone="gold" size={38} />
          <div>
            <h2 className="font-serif text-[24px] font-medium leading-tight tracking-tight">Your weaknesses</h2>
            <p className="text-[13px] text-faint">
              {s.games < n ? `Last ${n}: only ${s.games} reviewed so far` : `Based on your last ${games}`}
            </p>
          </div>
        </div>
        <div role="group" aria-label="Games to include" className="flex rounded-full bg-surface-2 p-1">
          {WINDOWS.map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={n === w}
              onClick={() => setN(w)}
              className={`pressable h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150 ${n === w ? "bg-surface-3 text-text" : "text-muted hover:text-text"}`}
            >
              Last {w}
            </button>
          ))}
        </div>
      </div>

      <AnalyzeRecent recent={recent} target={n} have={all.length} fetchMore={fetchMore} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div>
          {s.weaknesses.length === 0 ? (
            <p className="rounded-2xl bg-surface-2 p-4 text-[14px] text-muted">No mistakes in these games. Keep it up!</p>
          ) : (
            <ul className="space-y-3">
              {s.weaknesses.slice(0, 6).map((w) => {
                const info = WEAKNESSES[w.id];
                return (
                  <li key={w.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[14.5px] font-semibold">{info.name}</span>
                      <span className="flex items-baseline gap-3">
                        <span className="font-mono text-[13px] text-muted">
                          {w.count}× <span className="text-faint">· {w.perGame.toFixed(1)}/game</span>
                        </span>
                        <Link href={`/puzzles/${info.theme}`} className="text-[12.5px] font-semibold text-gold hover:underline">
                          Practise
                        </Link>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${(w.count / max) * 100}%`, background: w.id === top.id ? "var(--l-blunder)" : "var(--l-mistake)" }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-4">
          {advice && (
            <div className="flex items-start gap-3 rounded-2xl bg-surface-2 p-4">
              <Coach mood="thinking" size={44} />
              <p className="text-[14px] leading-relaxed text-text/90">
                <span className="font-semibold text-gold">Kibby says: </span>
                {WEAKNESSES[advice.id].name} {advice.id === top.id ? "cost you the most" : "keep showing up"} in your last {games} ({advice.count} time
                {advice.count === 1 ? "" : "s"}). {WEAKNESSES[advice.id].tip}
              </p>
            </div>
          )}
          <div className="rounded-2xl bg-surface-2 p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-faint">Accuracy by phase</p>
              {s.accuracy !== null && <p className="font-mono text-[13px] text-muted">avg {s.accuracy.toFixed(1)}%</p>}
            </div>
            <div className="mt-3 space-y-2.5">
              {PHASES.map(([p, label]) => {
                const v = s.phase[p];
                return (
                  <div key={p} className="grid grid-cols-[92px_1fr_44px] items-center gap-3 text-[13.5px]">
                    <span className={weakest?.[0] === p ? "font-semibold text-[var(--l-mistake)]" : "text-muted"}>{label}</span>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                      {v !== null && <div className="h-full rounded-full bg-text/80" style={{ width: `${v}%` }} />}
                    </div>
                    <span className="text-right font-mono">{v === null ? "—" : Math.round(v)}</span>
                  </div>
                );
              })}
            </div>
            <Trend values={s.trend} />
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

/** One click to review your latest linked games in a row and fill the dashboard. */
function AnalyzeRecent({
  recent,
  target,
  have,
  fetchMore,
}: {
  recent: RecentGame[];
  /** The window picked (10, 50 or 100). */
  target: number;
  /** Games already on the dashboard. */
  have: number;
  fetchMore?: FetchMine;
}) {
  const all = useInsights();
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  // Re-check after each game is added, so the count drops as the batch runs
  const pending = useMemo(() => gamesToAnalyse(recent).length, [recent, all]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => abort.current?.abort(), []);

  // Home only loads your latest games: a bigger window needs older ones fetched first
  // Last 50 / Last 100 picked but fewer games reviewed: say so plainly, and offer to fill it
  const missing = target > 10 && have < target ? target - have : 0;

  async function run(more: boolean) {
    const ctrl = (abort.current = new AbortController());
    setNote(null);
    // game 0 means "still fetching your games"
    setProgress({ game: more ? 0 : 1, games: more ? missing : pending, done: 0, total: 1 });
    try {
      const items = more ? await fetchMore!(target, ctrl.signal) : recent;
      const added = await analyseRecent(items, { signal: ctrl.signal, onProgress: setProgress });
      setNote(
        added
          ? `Done. ${added} game${added === 1 ? "" : "s"} added to your dashboard.`
          : more
            ? "No older games found on your linked accounts."
            : null,
      );
    } catch (e) {
      setNote(
        e instanceof AnalysisCancelled || ctrl.signal.aborted
          ? "Stopped. The games already finished are kept."
          : `Something went wrong: ${(e as Error).message}`,
      );
    } finally {
      setProgress(null);
    }
  }

  if (progress) {
    const share = ((Math.max(progress.game - 1, 0) + progress.done / Math.max(progress.total, 1)) / Math.max(progress.games, 1)) * 100;
    return (
      <div className="mt-4 rounded-2xl bg-surface-2 p-4" aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          {progress.game === 0 ? (
            <p className="text-[14px] font-semibold">Finding your older games…</p>
          ) : (
            <p className="text-[14px] font-semibold">
              Analysing game {progress.game} of {progress.games}
              <span className="ml-2 font-mono text-[12.5px] font-normal text-faint">
                move {Math.min(progress.done + 1, progress.total)}/{progress.total}
              </span>
            </p>
          )}
          <button type="button" onClick={() => abort.current?.abort()} className="btn btn-ghost h-9 px-3.5 text-[13px]">
            Cancel
          </button>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(share)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${share}%` }} />
        </div>
        <p className="mt-2 text-[12.5px] text-faint">Runs on your device. Keep this tab open.</p>
      </div>
    );
  }

  if (missing > 0)
    return (
      <div className="mt-4 rounded-2xl border border-[rgb(220_170_72/0.3)] bg-accent-soft p-4">
        <p className="text-[15px] font-semibold">
          Last {target} needs {target} reviewed games. You have {have} so far.
        </p>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
          So for now this shows all {have} of them.{" "}
          {fetchMore
            ? `Analyze ${missing} more from your linked account to fill it (about ${Math.max(1, Math.round((missing * 5) / 60))} min, on your device).`
            : "Link Chess.com or Lichess on Home, or review more games, to fill it."}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {fetchMore ? (
            <button type="button" onClick={() => run(true)} className="btn btn-gold h-11 px-5 text-[14px]">
              <Lightning size={16} weight="fill" />
              Analyze {missing} more game{missing === 1 ? "" : "s"}
            </button>
          ) : (
            <Link href="/review" className="btn btn-gold inline-flex h-11 px-5 text-[14px]">
              Review a game <ArrowRight size={15} weight="bold" />
            </Link>
          )}
          {note && <span className="text-[13px] text-muted">{note}</span>}
        </div>
      </div>
    );
  if (!pending) return note ? <p className="mt-4 text-[13.5px] text-muted">{note}</p> : null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="button" onClick={() => run(false)} className="btn btn-gold h-11 px-5 text-[14px]">
        <Lightning size={16} weight="fill" />
        {pending === recent.length ? `Analyze my last ${pending === 1 ? "game" : `${pending} games`}` : `Analyze ${pending} new game${pending === 1 ? "" : "s"}`}
      </button>
      <span className="text-[13px] text-faint">{note ?? "From your linked accounts, a few seconds a game."}</span>
    </div>
  );
}

/** Accuracy per game, oldest to newest. */
function Trend({ values }: { values: (number | null)[] }) {
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] !== null);
  if (pts.length < 2) return null;
  const W = 240;
  const H = 44;
  const x = (i: number) => (i / (values.length - 1)) * W;
  const y = (v: number) => H - (v / 100) * H;
  return (
    <div className="mt-4">
      <p className="text-[12px] text-faint">Accuracy trend</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1.5 h-11 w-full" preserveAspectRatio="none" role="img" aria-label="Accuracy per game, oldest to newest">
        <polyline
          points={pts.map(([i, v]) => `${x(i)},${y(v)}`).join(" ")}
          fill="none"
          stroke="var(--gold)"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
