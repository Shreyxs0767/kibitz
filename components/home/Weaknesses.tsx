"use client";

import { ArrowRight, BookOpen, Crown, Flag, GitFork, ShieldAlert, Swords, Trophy } from "lucide-react";
import { toneVar, type Tone } from "@/components/ui/FeatureIcon";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Coach } from "@/components/review/Coach";
import type { Phase } from "@/lib/analysis/types";
import { summarizeInsights, WEAKNESSES, type WeaknessId } from "@/lib/analysis/weakness";
import { analyseRecent, gamesToAnalyse, type BatchProgress, type RecentGame } from "@/lib/engine/batch";
import { AnalysisCancelled } from "@/lib/engine/engine";
import { useInsights } from "@/lib/profile";
import { play } from "@/lib/sound";

const WINDOWS = [10, 50, 100] as const;
const PHASES: [Phase, string, Tone][] = [
  ["opening", "Opening", "blue"],
  ["middlegame", "Middlegame", "violet"],
  ["endgame", "Endgame", "teal"],
];
/** An icon and colour for each kind of mistake. */
const LOOK: Record<WeaknessId, [typeof Flag, Tone]> = {
  hanging: [ShieldAlert, "red"],
  missedFork: [GitFork, "violet"],
  allowedFork: [GitFork, "orange"],
  allowedMate: [Crown, "red"],
  missedMate: [Crown, "gold"],
  missedWin: [Trophy, "gold"],
  opening: [BookOpen, "blue"],
  middlegame: [Swords, "violet"],
  endgame: [Flag, "teal"],
};

/** Fetches up to `want` of your games from your linked accounts, newest first. */
export type FetchMine = (want: number, signal: AbortSignal) => Promise<RecentGame[]>;

/** A small segmented toggle whose highlight slides to the picked option. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  render,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  render: (v: T) => string;
}) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className="relative flex rounded-lg border border-line p-0.5">
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          aria-pressed={value === o}
          onClick={() => {
            if (value !== o) play("click");
            onChange(o);
          }}
          className={`relative h-8 rounded-md px-3 text-[13px] transition-colors duration-150 ${value === o ? "text-text" : "text-muted hover:text-text"}`}
        >
          {value === o && (
            <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-md bg-surface-3" transition={{ type: "spring", duration: 0.3, bounce: 0.1 }} />
          )}
          <span className="relative">{render(o)}</span>
        </button>
      ))}
    </div>
  );
}

/** Your most common mistakes over your last 10, 50 or 100 reviewed games, with Kibby's advice and puzzles to fix them. */
export function Weaknesses({ recent = [], fetchMore }: { recent?: RecentGame[]; fetchMore?: FetchMine }) {
  const all = useInsights();
  const [n, setN] = useState<(typeof WINDOWS)[number]>(10);
  const s = useMemo(() => summarizeInsights(all, n), [all, n]);

  if (!all.length)
    return (
      <section className="panel p-6">
        <div className="flex items-start gap-4">
          <Coach mood="thinking" size={44} />
          <div>
            <h2 className="font-serif text-[25px] font-medium leading-tight">Your weaknesses</h2>
            <p className="mt-1.5 max-w-[60ch] text-[14.5px] leading-relaxed text-muted">
              Review a game and tap the side you played. Kibby keeps track of what keeps costing you games, like hanging
              pieces, missed forks or shaky endgames, and points you to the puzzles that fix it.
            </p>
            {!recent.length && (
              <Link href="/review" className="btn btn-primary mt-4 inline-flex h-10 px-4 text-[14px]">
                Review a game <ArrowRight size={15} />
              </Link>
            )}
          </div>
        </div>
        {/* Second child in both layouts, so the run survives the switch to the filled card when the first game lands */}
        <AnalyzeRecent recent={recent} target={10} have={0} fetchMore={fetchMore} />
      </section>
    );

  const top = s.weaknesses[0];
  const max = top?.count ?? 1;
  // Kibby's advice leads with a habit (hanging pieces, forks…) over a game phase: it's easier to act on
  const PHASE_IDS: string[] = ["opening", "middlegame", "endgame"];
  const advice = s.weaknesses.find((w) => !PHASE_IDS.includes(w.id)) ?? top;
  const weakest = PHASES.filter(([p]) => s.phase[p] !== null).sort((a, b) => s.phase[a[0]]! - s.phase[b[0]]!)[0];
  const games = s.games === 1 ? "game" : `${s.games} games`;

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-[25px] font-medium leading-tight">Your weaknesses</h2>
          <p className="text-[14px] text-muted">{s.games < n ? `Last ${n}: only ${s.games} reviewed so far` : `Based on your last ${games}`}</p>
        </div>
        <Segmented options={WINDOWS} value={n} onChange={setN} label="Games to include" render={(w) => `Last ${w}`} />
      </div>

      <AnalyzeRecent recent={recent} target={n} have={all.length} fetchMore={fetchMore} />

      <div className="mt-4 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="overflow-hidden panel">
          {!top ? (
            <p className="p-5 text-[14px] text-muted">No mistakes in these games. Keep it up!</p>
          ) : (
            <ol className="divide-y divide-line">
              {s.weaknesses.slice(0, 6).map((w, i) => (
                <WeaknessRow key={w.id} id={w.id} rank={i} count={w.count} perGame={w.perGame} share={w.count / max} />
              ))}
            </ol>
          )}
        </div>

        <div className="flex flex-col gap-5">
          {advice && (
            <div className="tinted panel p-5" style={toneVar("green")}>
              <div className="flex items-center gap-2.5">
                <Coach mood="thinking" size={28} />
                <p className="text-[14px] font-medium">Kibby says</p>
              </div>
              <p className="mt-3 text-[14px] leading-relaxed text-muted">
                <span className="font-medium text-text">{WEAKNESSES[advice.id].name}</span> {advice.id === top.id ? "cost you the most" : "keep showing up"} in
                your last {games} ({advice.count} time{advice.count === 1 ? "" : "s"}). {WEAKNESSES[advice.id].tip}
              </p>
            </div>
          )}
          <div className="flex-1 panel p-5">
            <div className="flex items-baseline justify-between">
              <p className="text-[14px] font-medium">Accuracy by phase</p>
              {s.accuracy !== null && <p className="font-mono text-[13px] text-muted">avg {s.accuracy.toFixed(1)}%</p>}
            </div>
            <ul className="mt-4 space-y-3">
              {PHASES.map(([p, label, tone]) => (
                <PhaseBar key={p} value={s.phase[p]} label={label} tone={tone} weak={weakest?.[0] === p} />
              ))}
            </ul>
            <Trend values={s.trend} />
          </div>
        </div>
      </div>
    </section>
  );
}

function WeaknessRow({ id, rank, count, perGame, share }: { id: WeaknessId; rank: number; count: number; perGame: number; share: number }) {
  const info = WEAKNESSES[id];
  const [Icon, tone] = LOOK[id];
  return (
    <li style={toneVar(tone)}>
      <Link href={`/puzzles/${info.theme}`} className={`group flex items-center gap-4 px-5 py-3.5 transition-colors duration-150 hover:bg-surface-2 ${rank === 0 ? "tinted" : ""}`}>
        <span className="icon-chip">
          <Icon size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[14.5px] font-medium">
              {info.name}
              {rank === 0 && <span className="ml-2 text-[12px] font-normal text-[var(--l-blunder)]">biggest leak</span>}
            </span>
            <span className="shrink-0 font-mono text-[12.5px] text-muted">{perGame.toFixed(1)} / game</span>
          </span>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-surface-3">
            <span className="block h-full rounded-full bg-[var(--tone)]" style={{ width: `${share * 100}%` }} />
          </span>
          {rank === 0 && <span className="mt-2 block text-[13px] leading-relaxed text-muted">{info.tip}</span>}
        </span>
        <span className="hidden w-16 whitespace-nowrap text-right font-mono text-[12px] text-faint sm:block">#{rank + 1} · {count}×</span>
        <ArrowRight size={14} className="shrink-0 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-text" />
      </Link>
    </li>
  );
}

/** One phase's accuracy as a label, a number and a thin bar. */
function PhaseBar({ value, label, weak, tone }: { value: number | null; label: string; weak: boolean; tone: Tone }) {
  return (
    <li style={toneVar(weak ? "orange" : tone)}>
      <div className="flex items-baseline justify-between text-[13.5px]">
        <span className={weak ? "font-medium text-text" : "text-muted"}>
          {label}
          {weak && <span className="ml-2 text-[12px] font-normal text-[var(--l-mistake)]">weakest</span>}
        </span>
        <span className="font-mono">{value === null ? "—" : Math.round(value)}</span>
      </div>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-3">
        <span className="block h-full rounded-full bg-[var(--tone)]" style={{ width: `${value ?? 0}%` }} />
      </span>
    </li>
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

  // Last 50 / Last 100 picked but fewer games reviewed: say so plainly, and offer to fill it
  const missing = target > 10 && have < target ? target - have : 0;

  async function run(more: boolean) {
    const ctrl = (abort.current = new AbortController());
    setNote(null);
    // engines 0 means "still starting / fetching your games"
    setProgress({ finished: 0, games: more ? missing : pending, fraction: 0, engines: 0 });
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
    const share = progress.fraction * 100;
    return (
      <div className="mt-4 panel p-4" aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          {progress.engines === 0 ? (
            <p className="text-[14px] font-medium">Getting your games ready…</p>
          ) : (
            <p className="text-[14px] font-medium">
              Analysed {progress.finished} of {progress.games} games
              <span className="ml-2 font-mono text-[12.5px] font-normal text-faint">{Math.round(share)}%</span>
            </p>
          )}
          <button type="button" onClick={() => abort.current?.abort()} className="btn btn-ghost h-9 px-3.5 text-[13px]">
            Cancel
          </button>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(share)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-text transition-[width] duration-300" style={{ width: `${share}%` }} />
        </div>
        <p className="mt-2 text-[12.5px] text-faint">
          {progress.engines > 1 ? `${progress.engines} engines working at once on your device.` : "Runs on your device."} Keep this tab open.
        </p>
      </div>
    );
  }

  if (missing > 0)
    return (
      <div className="mt-4 panel p-4">
        <p className="text-[14.5px] font-medium">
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
            <button type="button" onClick={() => run(true)} className="btn btn-primary h-10 px-4 text-[14px]">
              Analyze {missing} more game{missing === 1 ? "" : "s"}
            </button>
          ) : (
            <Link href="/review" className="btn btn-primary inline-flex h-10 px-4 text-[14px]">
              Review a game <ArrowRight size={15} />
            </Link>
          )}
          {note && <span className="text-[13px] text-muted">{note}</span>}
        </div>
      </div>
    );
  if (!pending) return note ? <p className="mt-4 text-[13.5px] text-muted">{note}</p> : null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="button" onClick={() => run(false)} className="btn btn-primary h-10 px-4 text-[14px]">
        {pending === recent.length ? `Analyze my last ${pending === 1 ? "game" : `${pending} games`}` : `Analyze ${pending} new game${pending === 1 ? "" : "s"}`}
      </button>
      <span className="text-[13px] text-faint">{note ?? "From your linked accounts, a few seconds a game."}</span>
    </div>
  );
}

/** Accuracy per game, oldest to newest, as a thin line. */
function Trend({ values }: { values: (number | null)[] }) {
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] !== null);
  if (pts.length < 2) return null;
  const W = 300;
  const H = 56;
  const vs = pts.map((p) => p[1]);
  // Zoom the y-axis to the games' own range, so small swings still show
  const lo = Math.max(0, Math.min(...vs) - 6);
  const hi = Math.min(100, Math.max(...vs) + 4);
  const x = (i: number) => (i / (values.length - 1)) * W;
  const y = (v: number) => H - ((v - lo) / Math.max(1, hi - lo)) * H;
  const line = pts.map(([i, v]) => `${x(i)},${y(v)}`).join(" L");
  const lv = pts[pts.length - 1][1];
  const half = Math.floor(vs.length / 2);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const delta = mean(vs.slice(half)) - mean(vs.slice(0, half));
  const color = delta >= 0 ? "var(--l-best)" : "var(--l-mistake)";
  return (
    <div className="mt-5 border-t border-line pt-4">
      <div className="flex items-baseline justify-between">
        <p className="text-[14px] font-medium">Accuracy trend</p>
        <p className="font-mono text-[12.5px]" style={{ color: delta >= 0 ? "var(--l-best)" : "var(--l-mistake)" }}>
          {delta >= 0 ? "+" : "−"}
          {Math.abs(delta).toFixed(1)} lately
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-14 w-full overflow-visible" preserveAspectRatio="none" role="img" aria-label="Accuracy per game, oldest to newest">
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.28" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`M${line} L${x(pts[pts.length - 1][0])},${H} L${x(pts[0][0])},${H} Z`} fill="url(#trend-fill)" />
        <path d={`M${line}`} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex justify-between text-[12px] text-faint">
        <span>Oldest</span>
        <span>
          Latest <span className="font-mono text-text">{Math.round(lv)}</span>
        </span>
      </div>
    </div>
  );
}
