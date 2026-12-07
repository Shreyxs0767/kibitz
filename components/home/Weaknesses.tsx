"use client";

import {
  ArrowRight,
  ArrowsSplit,
  BookOpen,
  Crown,
  CrownSimple,
  FlagCheckered,
  GitFork,
  Lightning,
  Sword,
  Target,
  Trophy,
  Warning,
  type Icon,
} from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Coach } from "@/components/review/Coach";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import type { Phase } from "@/lib/analysis/types";
import { summarizeInsights, WEAKNESSES, type WeaknessId } from "@/lib/analysis/weakness";
import { analyseRecent, gamesToAnalyse, type BatchProgress, type RecentGame } from "@/lib/engine/batch";
import { AnalysisCancelled } from "@/lib/engine/engine";
import { useInsights } from "@/lib/profile";
import { play } from "@/lib/sound";

const WINDOWS = [10, 50, 100] as const;
const PHASES: [Phase, string][] = [
  ["opening", "Opening"],
  ["middlegame", "Middlegame"],
  ["endgame", "Endgame"],
];
const ICONS: Record<WeaknessId, Icon> = {
  hanging: Warning,
  missedFork: GitFork,
  allowedFork: ArrowsSplit,
  allowedMate: Crown,
  missedMate: CrownSimple,
  missedWin: Trophy,
  opening: BookOpen,
  middlegame: Sword,
  endgame: FlagCheckered,
};
const ease = [0.23, 1, 0.32, 1] as const;
// Worst first: red, then orange, then yellow
const severity = (rank: number) => (rank === 0 ? "var(--l-blunder)" : rank < 3 ? "var(--l-mistake)" : "var(--l-inaccuracy)");

/** Fetches up to `want` of your games from your linked accounts, newest first. */
export type FetchMine = (want: number, signal: AbortSignal) => Promise<RecentGame[]>;

/** A pill toggle whose highlight slides to the picked option. */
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
    <div role="group" aria-label={label} className="relative flex rounded-full border border-line bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          aria-pressed={value === o}
          onClick={() => {
            if (value !== o) play("click");
            onChange(o);
          }}
          className={`pressable relative h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150 ${value === o ? "text-text" : "text-muted hover:text-text"}`}
        >
          {value === o && (
            <motion.span
              layoutId={`seg-${id}`}
              className="absolute inset-0 rounded-full bg-surface-3 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_4px_12px_-6px_rgb(0_0_0/0.6)]"
              transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
            />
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

  const [top, ...rest] = s.weaknesses;
  const max = top?.count ?? 1;
  // Kibby's advice leads with a habit (hanging pieces, forks…) over a game phase: it's easier to act on
  const PHASE_IDS: string[] = ["opening", "middlegame", "endgame"];
  const advice = s.weaknesses.find((w) => !PHASE_IDS.includes(w.id)) ?? top;
  const weakest = PHASES.filter(([p]) => s.phase[p] !== null).sort((a, b) => s.phase[a[0]]! - s.phase[b[0]]!)[0];
  const games = s.games === 1 ? "game" : `${s.games} games`;

  return (
    <SpotlightCard className="p-6 md:p-7">
      <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgb(220_67_76/0.12),transparent)]" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FeatureIcon icon={Target} tone="gold" size={38} />
          <div>
            <h2 className="font-serif text-[24px] font-medium leading-tight tracking-tight">Your weaknesses</h2>
            <p className="text-[13px] text-faint">{s.games < n ? `Last ${n}: only ${s.games} reviewed so far` : `Based on your last ${games}`}</p>
          </div>
        </div>
        <Segmented options={WINDOWS} value={n} onChange={setN} label="Games to include" render={(w) => `Last ${w}`} />
      </div>

      <AnalyzeRecent recent={recent} target={n} have={all.length} fetchMore={fetchMore} />

      <div className="relative mt-6 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div>
          {!top ? (
            <p className="rounded-2xl bg-surface-2 p-4 text-[14px] text-muted">No mistakes in these games. Keep it up!</p>
          ) : (
            <>
              <BiggestLeak id={top.id} count={top.count} perGame={top.perGame} />
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface-2/60">
                {rest.slice(0, 5).map((w, i) => (
                  <WeaknessRow key={w.id} id={w.id} rank={i + 1} count={w.count} perGame={w.perGame} share={w.count / max} />
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {advice && (
            <div className="flex items-end gap-3">
              <Coach mood="thinking" size={48} />
              {/* A speech bubble, its tail pointing at Kibby */}
              <div className="relative flex-1 rounded-2xl rounded-bl-md border border-[rgb(220_170_72/0.22)] bg-[linear-gradient(160deg,rgb(220_170_72/0.12),rgb(220_170_72/0.03))] p-4">
                <p className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-gold">Kibby says</p>
                <p className="mt-1 text-[14px] leading-relaxed text-text/90">
                  <span className="font-semibold">{WEAKNESSES[advice.id].name}</span> {advice.id === top.id ? "cost you the most" : "keep showing up"} in
                  your last {games} ({advice.count} time{advice.count === 1 ? "" : "s"}). {WEAKNESSES[advice.id].tip}
                </p>
              </div>
            </div>
          )}
          <div className="flex-1 rounded-2xl border border-line bg-surface-2/60 p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">Accuracy by phase</p>
              {s.accuracy !== null && (
                <p className="text-[12px] text-faint">
                  avg <span className="font-mono text-[15px] font-semibold text-text">{s.accuracy.toFixed(1)}%</span>
                </p>
              )}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {PHASES.map(([p, label]) => (
                <Ring key={p} value={s.phase[p]} label={label} weak={weakest?.[0] === p} />
              ))}
            </div>
            <Trend values={s.trend} />
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

/** The top weakness, as a highlighted tile with its fix. */
function BiggestLeak({ id, count, perGame }: { id: WeaknessId; count: number; perGame: number }) {
  const info = WEAKNESSES[id];
  const Glyph = ICONS[id];
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[rgb(220_67_76/0.3)] bg-[linear-gradient(135deg,rgb(220_67_76/0.16),rgb(220_67_76/0.03)_60%)] p-5">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[radial-gradient(closest-side,rgb(220_67_76/0.25),transparent)]" />
      <div className="relative flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--l-blunder)] text-white shadow-[0_10px_24px_-10px_var(--l-blunder),inset_0_1px_0_rgb(255_255_255/0.3)]">
          <Glyph size={24} weight="fill" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[var(--l-blunder)]">Biggest leak</p>
          <h3 className="mt-0.5 font-serif text-[23px] font-medium leading-tight">{info.name}</h3>
          <p className="mt-1.5 max-w-[46ch] text-[13.5px] leading-relaxed text-muted">{info.tip}</p>
        </div>
        <div className="text-right">
          <p className="font-serif text-[40px] font-medium leading-none tabular-nums">{perGame.toFixed(1)}</p>
          <p className="mt-1 text-[11.5px] text-faint">per game · {count}×</p>
        </div>
      </div>
      <Link href={`/puzzles/${info.theme}`} className="btn btn-gold relative mt-4 inline-flex h-10 px-4 text-[13.5px]">
        Practise {info.name.toLowerCase()} <ArrowRight size={14} weight="bold" />
      </Link>
    </div>
  );
}

function WeaknessRow({ id, rank, count, perGame, share }: { id: WeaknessId; rank: number; count: number; perGame: number; share: number }) {
  const info = WEAKNESSES[id];
  const Glyph = ICONS[id];
  const color = severity(rank);
  const reduce = useReducedMotion();
  return (
    <li>
      <Link href={`/puzzles/${info.theme}`} className="group flex items-center gap-3.5 px-4 py-3 transition-colors duration-150 hover:bg-surface-3/60">
        <span className="w-4 text-center font-mono text-[12px] text-faint">{rank + 1}</span>
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
          style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}
        >
          <Glyph size={18} weight="bold" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[14.5px] font-semibold">{info.name}</span>
            <span className="shrink-0 font-mono text-[12.5px] text-muted">
              {perGame.toFixed(1)}
              <span className="text-faint">/game</span>
            </span>
          </span>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-surface-3">
            <motion.span
              className="block h-full origin-left rounded-full"
              style={{ background: color, width: `${share * 100}%` }}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.7, delay: 0.1 + rank * 0.06, ease }}
            />
          </span>
        </span>
        <span className="hidden w-9 text-right font-mono text-[12px] text-faint sm:block">{count}×</span>
        <ArrowRight size={15} className="shrink-0 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-gold" />
      </Link>
    </li>
  );
}

/** A ring that fills to the phase's accuracy. */
function Ring({ value, label, weak }: { value: number | null; label: string; weak: boolean }) {
  const reduce = useReducedMotion();
  const r = 26;
  const c = 2 * Math.PI * r;
  const color = weak ? "var(--l-mistake)" : "var(--gold)";
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[74px] w-[74px]">
        <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx={32} cy={32} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={5} />
          {value !== null && (
            <motion.circle
              cx={32}
              cy={32}
              r={r}
              fill="none"
              stroke={color}
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray={c}
              initial={reduce ? false : { strokeDashoffset: c }}
              animate={{ strokeDashoffset: c * (1 - value / 100) }}
              transition={{ duration: 0.9, ease }}
            />
          )}
        </svg>
        <span className="absolute inset-0 grid place-items-center font-mono text-[17px] font-semibold tabular-nums">
          {value === null ? "—" : Math.round(value)}
        </span>
      </div>
      <span className={`mt-1.5 text-[13px] ${weak ? "font-semibold text-[var(--l-mistake)]" : "text-muted"}`}>{label}</span>
      <span className={`text-[10.5px] font-bold uppercase tracking-[0.08em] ${weak ? "text-[var(--l-mistake)]" : "invisible"}`}>Weakest</span>
    </div>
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
      <div className="mt-4 rounded-2xl bg-surface-2 p-4" aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          {progress.engines === 0 ? (
            <p className="text-[14px] font-semibold">Getting your games ready…</p>
          ) : (
            <p className="text-[14px] font-semibold">
              Analysed {progress.finished} of {progress.games} games
              <span className="ml-2 font-mono text-[12.5px] font-normal text-faint">{Math.round(share)}%</span>
            </p>
          )}
          <button type="button" onClick={() => abort.current?.abort()} className="btn btn-ghost h-9 px-3.5 text-[13px]">
            Cancel
          </button>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(share)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${share}%` }} />
        </div>
        <p className="mt-2 text-[12.5px] text-faint">
          {progress.engines > 1 ? `${progress.engines} engines working at once on your device.` : "Runs on your device."} Keep this tab open.
        </p>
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

/** Accuracy per game, oldest to newest, as a filled area with the latest game marked. */
function Trend({ values }: { values: (number | null)[] }) {
  const gradient = useId();
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] !== null);
  if (pts.length < 2) return null;
  const W = 300;
  const H = 64;
  const vs = pts.map((p) => p[1]);
  // Zoom the y-axis to the games' own range, so small swings still show
  const lo = Math.max(0, Math.min(...vs) - 6);
  const hi = Math.min(100, Math.max(...vs) + 4);
  const x = (i: number) => (i / (values.length - 1)) * W;
  const y = (v: number) => H - ((v - lo) / Math.max(1, hi - lo)) * H;
  const line = pts.map(([i, v]) => `${x(i)},${y(v)}`).join(" L");
  const [li, lv] = pts[pts.length - 1];
  const half = Math.floor(vs.length / 2);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const delta = mean(vs.slice(half)) - mean(vs.slice(0, half));
  return (
    <div className="mt-5 border-t border-line pt-4">
      <div className="flex items-baseline justify-between">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">Accuracy trend</p>
        <p className="font-mono text-[12.5px] font-semibold" style={{ color: delta >= 0 ? "var(--l-best)" : "var(--l-mistake)" }}>
          {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)} lately
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-16 w-full overflow-visible" preserveAspectRatio="none" role="img" aria-label="Accuracy per game, oldest to newest">
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--gold)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`M${x(pts[0][0])},${H} L${line} L${x(li)},${H} Z`} fill={`url(#${gradient})`} />
        <path d={`M${line}`} fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-faint">
        <span>Oldest</span>
        <span>
          Latest <span className="font-mono font-semibold text-gold">{Math.round(lv)}</span>
        </span>
      </div>
    </div>
  );
}
