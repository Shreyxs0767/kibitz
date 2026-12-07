"use client";

import { motion } from "motion/react";

export interface RadarSeries {
  /** 0–100 per axis; null is drawn at the centre. */
  values: (number | null)[];
  color: string;
  dashed?: boolean;
}

const W = 420;
const H = 340;
const CX = W / 2;
const CY = H / 2 + 4;
const R = 112;
const RINGS = [25, 50, 75, 100];

const at = (i: number, n: number, r: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)] as const;
};
const shape = (vals: number[], n: number) => vals.map((v, i) => at(i, n, (v / 100) * R).join(",")).join(" ");

/**
 * A spider chart: one spoke per axis, 0 at the centre and 100 at the rim, with
 * rings every 25. Each series is a filled shape; numbers go under the labels.
 */
export function Radar({
  axes,
  series,
  showValues = true,
  label,
}: {
  axes: { name: string; sub?: string }[];
  series: RadarSeries[];
  showValues?: boolean;
  label: string;
}) {
  const n = axes.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
      {RINGS.map((ring) => (
        <polygon
          key={ring}
          points={shape(Array(n).fill(ring), n)}
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth={1}
          strokeDasharray={ring === 100 ? undefined : "3 4"}
        />
      ))}
      {axes.map((_, i) => {
        const [x, y] = at(i, n, R);
        return <line key={i} x1={CX} y1={CY} x2={x} y2={y} stroke="var(--line)" strokeWidth={1} />;
      })}

      {series.map((s, k) => {
        const vals = s.values.map((v) => v ?? 0);
        return (
          <motion.g
            key={k}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", duration: 0.6, bounce: 0.15, delay: k * 0.08 }}
            style={{ transformOrigin: `${CX}px ${CY}px` }}
          >
            <polygon
              points={shape(vals, n)}
              fill={`color-mix(in srgb, ${s.color} 16%, transparent)`}
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeDasharray={s.dashed ? "5 4" : undefined}
            />
            {!s.dashed &&
              vals.map((v, i) => {
                const [x, y] = at(i, n, (v / 100) * R);
                return <circle key={i} cx={x} cy={y} r={3.5} fill="var(--surface)" stroke={s.color} strokeWidth={2} />;
              })}
          </motion.g>
        );
      })}

      {axes.map((axis, i) => {
        const [x, y] = at(i, n, R + 18);
        const anchor = Math.abs(x - CX) < 4 ? "middle" : x > CX ? "start" : "end";
        // Labels above the top spoke sit higher; below the bottom one, lower
        const dy = y < CY - R / 2 ? -14 : y > CY + R / 2 ? 10 : -4;
        const v = series[0]?.values[i];
        return (
          <text key={i} x={x} y={y + dy} textAnchor={anchor} className="fill-current">
            <tspan className="text-[14px] font-semibold" fill="var(--text)">
              {axis.name}
            </tspan>
            {axis.sub && (
              <tspan x={x} dy={14} className="text-[11.5px]" fill="var(--faint)">
                {axis.sub}
              </tspan>
            )}
            {showValues && (
              <tspan x={x} dy={16} className="font-mono text-[15px] font-semibold" fill="var(--gold)">
                {v ?? "—"}
              </tspan>
            )}
          </text>
        );
      })}
    </svg>
  );
}
