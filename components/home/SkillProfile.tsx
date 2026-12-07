"use client";

import { ArrowRight, ChartPolar, Lightning } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { Radar } from "@/components/ui/Radar";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { gradeOf, type Grade, SKILLS, skillProfile } from "@/lib/analysis/skills";
import { isComplete } from "@/lib/analysis/weakness";
import { analyseRecent, type BatchProgress } from "@/lib/engine/batch";
import { useInsights } from "@/lib/profile";
import type { FetchMine } from "./Weaknesses";

const GRADES: Record<Grade, { label: string; color: string }> = {
  strong: { label: "Strong", color: "var(--l-best)" },
  developing: { label: "Developing", color: "var(--gold)" },
  weak: { label: "Weak spot", color: "var(--l-blunder)" },
};

/** Nine skills on one chart, scored 0–100 from your reviewed games, each with puzzles to train it. */
export function SkillProfile({ fetchMore }: { fetchMore?: FetchMine }) {
  const all = useInsights();
  const skills = useMemo(() => skillProfile(all), [all]);
  const stale = all.filter((g) => !isComplete(g)).length;
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  if (all.length < 3) return null;

  // Games checked before conversion, resourcefulness and time were tracked: fetch them again and re-check
  async function fillIn() {
    if (!fetchMore) return;
    const ctrl = (abort.current = new AbortController());
    setNote(null);
    setProgress({ finished: 0, games: stale, fraction: 0, engines: 0 });
    try {
      const n = await analyseRecent(await fetchMore(all.length, ctrl.signal), { signal: ctrl.signal, onProgress: setProgress });
      setNote(n ? `Done. ${n} game${n === 1 ? "" : "s"} updated.` : "Those games are no longer on your account, so new reviews will fill these in.");
    } catch (e) {
      setNote(ctrl.signal.aborted ? "Stopped. The games already updated are kept." : `Something went wrong: ${(e as Error).message}`);
    } finally {
      setProgress(null);
    }
  }

  return (
    <SpotlightCard className="p-6">
      <div className="flex items-center gap-3">
        <FeatureIcon icon={ChartPolar} tone="gold" size={38} />
        <div>
          <h2 className="font-serif text-[24px] font-medium leading-tight tracking-tight">Skill profile</h2>
          <p className="text-[13px] text-faint">From your last {all.length} reviewed games</p>
        </div>
      </div>

      {progress ? (
        <div className="mt-4 rounded-2xl bg-surface-2 p-4" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[14px] font-semibold">
              {progress.engines === 0 ? "Getting your games ready…" : `Updated ${progress.finished} of ${progress.games} games`}
            </p>
            <button type="button" onClick={() => abort.current?.abort()} className="btn btn-ghost h-9 px-3.5 text-[13px]">
              Cancel
            </button>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${progress.fraction * 100}%` }} />
          </div>
        </div>
      ) : stale > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[rgb(220_170_72/0.3)] bg-accent-soft p-4">
          <p className="min-w-[240px] flex-1 text-[13.5px] leading-relaxed">
            <span className="font-semibold">Conversion, resourcefulness and time management are new.</span>{" "}
            <span className="text-muted">
              {stale} of your games were checked before they existed
              {fetchMore ? ", so they don't count yet." : ". Games you review from now on fill them in."}
            </span>
          </p>
          {fetchMore && (
            <button type="button" onClick={fillIn} className="btn btn-gold h-10 px-4 text-[13.5px]">
              <Lightning size={15} weight="fill" /> Fill them in (about {Math.max(1, Math.round((stale * 1.5) / 60))} min)
            </button>
          )}
        </div>
      ) : (
        note && <p className="mt-4 text-[13.5px] text-muted">{note}</p>
      )}

      <div className="mt-4 grid items-center gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="mx-auto w-full max-w-[500px]">
          <Radar
            label={`Your ${skills.length} skills, scored 0 to 100`}
            axes={skills.map((s) => ({ name: SKILLS[s.id].name }))}
            series={[{ values: skills.map((s) => s.score), color: "var(--gold)" }]}
          />
        </div>
        <ul className="space-y-2">
          {skills.map((s) => {
            const grade = s.score === null ? null : GRADES[gradeOf(s.score)];
            return (
              <li key={s.id}>
                <Link
                  href={`/puzzles/${SKILLS[s.id].theme}`}
                  className="pressable group flex items-center gap-3 rounded-2xl border border-line bg-surface-2 px-4 py-3 hover:bg-surface-3"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: grade?.color ?? "var(--faint)" }} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{SKILLS[s.id].name}</span>
                    <span className="block truncate text-[12.5px] text-faint">{SKILLS[s.id].about}</span>
                  </span>
                  <span className="font-mono text-[20px] font-semibold tabular-nums" style={{ color: grade?.color }}>
                    {s.score ?? "—"}
                  </span>
                  {grade && (
                    <span
                      className="w-[92px] rounded-lg py-1 text-center text-[11px] font-bold uppercase tracking-[0.06em]"
                      style={{ color: grade.color, background: `color-mix(in srgb, ${grade.color} 14%, transparent)` }}
                    >
                      {grade.label}
                    </span>
                  )}
                  <ArrowRight size={15} className="shrink-0 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-gold" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-5 text-[12.5px] leading-relaxed text-faint">
        Scores are out of 100 on a fixed scale, so they move as you improve. Opening, middlegame and endgame are your accuracy there; tactics and safety
        drop with each missed chance or blunder per game; consistency is how little your accuracy swings. Conversion is how often you won after reaching
        80% winning chances, resourcefulness how often you avoided losing after dropping to 20%, and time management how rarely you were down to the
        last tenth of your clock (0 for a loss on time). Tap a skill to train it.
      </p>
    </SpotlightCard>
  );
}
