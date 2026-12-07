"use client";

import { ArrowRight, ChartPolar } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo } from "react";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { Radar } from "@/components/ui/Radar";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { gradeOf, type Grade, SKILLS, skillProfile } from "@/lib/analysis/skills";
import { useInsights } from "@/lib/profile";

const GRADES: Record<Grade, { label: string; color: string }> = {
  strong: { label: "Strong", color: "var(--l-best)" },
  developing: { label: "Developing", color: "var(--gold)" },
  weak: { label: "Weak spot", color: "var(--l-blunder)" },
};

/** Six skills on one chart, scored 0–100 from your reviewed games, each with puzzles to train it. */
export function SkillProfile() {
  const all = useInsights();
  const skills = useMemo(() => skillProfile(all), [all]);
  if (all.length < 3) return null;

  return (
    <SpotlightCard className="p-6">
      <div className="flex items-center gap-3">
        <FeatureIcon icon={ChartPolar} tone="gold" size={38} />
        <div>
          <h2 className="font-serif text-[24px] font-medium leading-tight tracking-tight">Skill profile</h2>
          <p className="text-[13px] text-faint">From your last {all.length} reviewed games</p>
        </div>
      </div>

      <div className="mt-4 grid items-center gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="mx-auto w-full max-w-[440px]">
          <Radar
            label="Your six skills, scored 0 to 100"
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
        drop with each missed chance or blunder per game; consistency is how little your accuracy swings. Tap a skill to train it.
      </p>
    </SpotlightCard>
  );
}
