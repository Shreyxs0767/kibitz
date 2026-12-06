"use client";

import { motion } from "motion/react";
import CountUp from "@/components/ui/CountUp";

export function accuracyTone(acc: number | null) {
  if (acc === null) return "var(--faint)";
  if (acc >= 90) return "var(--l-best)";
  if (acc >= 80) return "var(--l-excellent)";
  if (acc >= 70) return "var(--l-inaccuracy)";
  if (acc >= 55) return "var(--l-mistake)";
  return "var(--l-blunder)";
}

/** A ring that fills to the player's accuracy, with the number rolling up inside. */
export function AccuracyRing({ value, size = 92 }: { value: number | null; size?: number }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  const tone = accuracyTone(value);
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="8" />
        <motion.circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - (value ?? 0) / 100) }}
          transition={{ duration: 1, ease: [0.23, 1, 0.32, 1], delay: 0.1 }}
          style={{ filter: `drop-shadow(0 0 6px color-mix(in srgb, ${tone} 45%, transparent))` }}
        />
      </svg>
      <span className="relative text-[22px] font-semibold tracking-tight">
        {value === null ? "—" : <CountUp to={value} decimals={1} duration={1} mode="roll" trigger="load" />}
      </span>
    </div>
  );
}
