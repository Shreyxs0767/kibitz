"use client";

import { ArrowRight, BookOpen, Crosshair, Flag, Gauge, LifeBuoy, ShieldCheck, Swords, Timer, Trophy } from "lucide-react";
import { ink, TONES, toneVar, type Tone } from "@/components/ui/FeatureIcon";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Radar } from "@/components/ui/Radar";
import { gradeOf, type Grade, SKILLS, skillProfile } from "@/lib/analysis/skills";
import { isComplete } from "@/lib/analysis/weakness";
import { analyseRecent, type BatchProgress } from "@/lib/engine/batch";
import { useInsights } from "@/lib/profile";
import type { SkillId } from "@/lib/analysis/skills";
import type { FetchMine } from "./Weaknesses";

/** An icon and colour for each skill. */
const LOOK: Record<SkillId, [typeof Flag, Tone]> = {
  opening: [BookOpen, "blue"],
  middlegame: [Swords, "violet"],
  endgame: [Flag, "teal"],
  tactics: [Crosshair, "orange"],
  safety: [ShieldCheck, "green"],
  consistency: [Gauge, "gold"],
  conversion: [Trophy, "gold"],
  resourcefulness: [LifeBuoy, "red"],
  time: [Timer, "blue"],
};

const GRADES: Record<Grade, { label: string; color: string }> = {
  strong: { label: "Strong", color: "var(--l-best)" },
  developing: { label: "Developing", color: "var(--muted)" },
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
  const scored = skills.filter((s): s is typeof s & { score: number } => s.score !== null);
  const overall = scored.length ? Math.round(scored.reduce((a, s) => a + s.score, 0) / scored.length) : null;
  const best = scored.reduce<(typeof scored)[number] | null>((a, s) => (!a || s.score > a.score ? s : a), null);
  const worst = scored.reduce<(typeof scored)[number] | null>((a, s) => (!a || s.score < a.score ? s : a), null);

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
    <section>
      <div className="mb-4">
        <h2 className="font-serif text-[25px] font-medium leading-tight">Skill profile</h2>
        <p className="text-[14px] text-muted">From your last {all.length} reviewed games. Tap a skill to train it.</p>
      </div>

      {progress ? (
        <div className="mb-4 panel p-4" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[14px] font-medium">
              {progress.engines === 0 ? "Getting your games ready…" : `Updated ${progress.finished} of ${progress.games} games`}
            </p>
            <button type="button" onClick={() => abort.current?.abort()} className="btn btn-ghost h-9 px-3.5 text-[13px]">
              Cancel
            </button>
          </div>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-text transition-[width] duration-300" style={{ width: `${progress.fraction * 100}%` }} />
          </div>
        </div>
      ) : stale > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-3 panel p-4">
          <p className="min-w-[240px] flex-1 text-[13.5px] leading-relaxed">
            <span className="font-medium">Conversion, resourcefulness and time management are new.</span>{" "}
            <span className="text-muted">
              {stale} of your games were checked before they existed
              {fetchMore ? ", so they don't count yet." : ". Games you review from now on fill them in."}
            </span>
          </p>
          {fetchMore && (
            <button type="button" onClick={fillIn} className="btn btn-ghost h-9 px-3.5 text-[13px]">
              Fill them in (about {Math.max(1, Math.round((stale * 1.5) / 60))} min)
            </button>
          )}
        </div>
      ) : (
        note && <p className="mb-4 text-[13.5px] text-muted">{note}</p>
      )}

      <div className="grid overflow-hidden panel lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col border-b border-line p-6 lg:border-b-0 lg:border-r">
          {/* Headline numbers: overall score, best and weakest skill */}
          <dl className="grid grid-cols-3 gap-2.5">
            {(
              [
                ["Overall", overall ?? "—", "blue"],
                ["Best", best ? SKILLS[best.id].name : "—", "green"],
                ["Work on", worst ? SKILLS[worst.id].name : "—", "red"],
              ] as const
            ).map(([k, v, tone]) => (
              <div key={k} className="tinted flex flex-col rounded-xl border border-line px-3.5 py-3" style={toneVar(tone)}>
                <dt className="order-last mt-1 text-[12px] font-medium text-muted">{k}</dt>
                <dd className="text-[15px] font-semibold leading-tight [overflow-wrap:anywhere] text-[var(--tone)]">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mx-auto mt-4 flex w-full max-w-[440px] flex-1 items-center">
            <Radar
              label={`Your ${skills.length} skills, scored 0 to 100`}
              axes={skills.map((s) => ({ name: SKILLS[s.id].name }))}
              series={[{ values: skills.map((s) => s.score), color: ink(...TONES.blue) }]}
            />
          </div>
        </div>
        <ul className="divide-y divide-line">
          {skills.map((s) => {
            const grade = s.score === null ? null : GRADES[gradeOf(s.score)];
            return (
              <li key={s.id}>
                <Link
                  href={`/puzzles/${SKILLS[s.id].theme}`}
                  className="group flex items-center gap-4 px-5 py-3 transition-colors hover:bg-surface-2"
                  style={toneVar(LOOK[s.id][1])}
                >
                  <span className="icon-chip">
                    {(() => {
                      const Icon = LOOK[s.id][0];
                      return <Icon size={17} />;
                    })()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-medium">{SKILLS[s.id].name}</span>
                    <span className="block truncate text-[12.5px] text-faint">{SKILLS[s.id].about}</span>
                    <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-surface-3">
                      <span className="block h-full rounded-full bg-[var(--tone)]" style={{ width: `${s.score ?? 0}%` }} />
                    </span>
                  </span>
                  {grade && (
                    <span
                      className="hidden h-6 shrink-0 items-center rounded-full px-2.5 text-[12px] font-semibold sm:inline-flex"
                      style={{ color: grade.color, background: `color-mix(in srgb, ${grade.color} 14%, transparent)` }}
                    >
                      {grade.label}
                    </span>
                  )}
                  <span className="w-9 text-right font-mono text-[16px] tabular-nums">{s.score ?? "—"}</span>
                  <ArrowRight size={14} className="shrink-0 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-text" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-4 max-w-[90ch] text-[12.5px] leading-relaxed text-faint">
        Scores are out of 100 on a fixed scale, so they move as you improve. Opening, middlegame and endgame are your accuracy there; tactics and safety
        drop with each missed chance or blunder per game; consistency is how little your accuracy swings. Conversion is how often you won after reaching
        80% winning chances, resourcefulness how often you avoided losing after dropping to 20%, and time management how rarely you were down to the
        last tenth of your clock (0 for a loss on time).
      </p>
    </section>
  );
}
