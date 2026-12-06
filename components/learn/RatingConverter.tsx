"use client";

import { Info } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { convertRating, poolRange, POOLS, SOURCE, type Pool } from "@/lib/learn/ratings";

/** Estimates what a rating in one pool is worth in the others. */
export function RatingConverter() {
  const [from, setFrom] = useState<Pool>("ccRapid");
  const [text, setText] = useState("1200");
  const value = Number(text);
  const valid = text !== "" && Number.isFinite(value) && value >= 100 && value <= 3500;

  return (
    <div className="mx-auto w-full max-w-[960px] space-y-6 pb-10">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}>
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f1cd76]">Rating converter</p>
        <h1 className="mt-2 font-serif text-[42px] font-medium leading-[1.04] tracking-tight md:text-[52px]">
          What&apos;s my rating <em className="text-[#f1cd76]">over there</em>?
        </h1>
        <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-muted">
          Every site has its own scale. Enter a rating and see roughly where the same strength lands elsewhere.
        </p>
      </motion.div>

      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.06, duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
        className="glass relative overflow-hidden rounded-[30px] p-6 md:p-8"
      >
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgb(241_205_118/0.18),transparent_70%)]" />
        <div className="relative grid gap-6 md:grid-cols-[minmax(0,1fr)_220px] md:items-end">
          <fieldset>
            <legend className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">I&apos;m rated on</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {POOLS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setFrom(p.id)}
                  aria-pressed={from === p.id}
                  className={`pressable relative rounded-full px-3.5 py-2 text-[13.5px] font-medium ${from === p.id ? "text-[#1a1608]" : "bg-surface-2 text-muted hover:text-text"}`}
                >
                  {from === p.id && <motion.span layoutId="pool" className="absolute inset-0 rounded-full bg-[#f1cd76]" transition={{ type: "spring", duration: 0.4, bounce: 0.15 }} />}
                  <span className="relative">{p.name}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">Rating</span>
            <input
              inputMode="numeric"
              value={text}
              onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 4))}
              className="mt-2 h-16 w-full rounded-2xl border border-line-strong bg-surface-2 px-4 font-mono text-[34px] font-semibold tabular-nums outline-none focus:border-[#f1cd76]"
            />
            {!valid && <span className="mt-1.5 block text-[12.5px] text-[var(--l-mistake)]">Enter a rating between 100 and 3500.</span>}
          </label>
        </div>
      </motion.section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {POOLS.filter((p) => p.id !== from).map((p, i) => {
          const out = valid ? convertRating(value, from, p.id) : null;
          return (
            <motion.div
              key={p.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.04, duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
              className="rounded-[22px] border border-line bg-surface p-5 shadow-[var(--shadow)]"
            >
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">{p.name}</p>
              <div className="mt-3 h-[40px] overflow-hidden">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.p
                    key={out ?? "none"}
                    initial={{ y: 22, opacity: 0, filter: "blur(3px)" }}
                    animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                    exit={{ y: -22, opacity: 0, filter: "blur(3px)" }}
                    transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                    className="font-mono text-[36px] font-semibold leading-none tabular-nums"
                  >
                    {out != null ? `≈${out}` : "–"}
                  </motion.p>
                </AnimatePresence>
              </div>
              <p className="mt-2 text-[12.5px] text-muted">
                {out != null
                  ? p.spread
                    ? `Most players within ±${p.spread}`
                    : "The survey's baseline"
                  : valid
                    ? `Survey covers ${poolRange(p.id).join("–")}`
                    : ""}
              </p>
            </motion.div>
          );
        })}
      </div>

      <p className="flex gap-2 rounded-2xl bg-surface-2 p-4 text-[13.5px] leading-relaxed text-muted">
        <Info size={18} weight="duotone" className="mt-0.5 shrink-0 text-[#f1cd76]" />
        <span>
          Based on the{" "}
          <a href={SOURCE.url} target="_blank" rel="noreferrer" className="font-semibold text-text underline decoration-line-strong underline-offset-2 hover:decoration-[#f1cd76]">
            {SOURCE.name}
          </a>
          : {SOURCE.note} These are averages: half of real players land inside the ± range, the rest further away. FIDE ratings start at 1400, so
          beginners have no FIDE equivalent.
        </span>
      </p>
    </div>
  );
}
