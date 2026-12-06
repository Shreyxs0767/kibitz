"use client";

import { ArrowRight, MagnifyingGlass, SpeakerHigh } from "@phosphor-icons/react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { GLOSSARY } from "@/lib/learn/glossary";
import { speak, useVoice } from "@/lib/speech";

const SORTED = [...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term));

/** Every chess word a beginner meets, searchable, with a link to practise it. */
export function Glossary() {
  const [query, setQuery] = useState("");
  const voice = useVoice();
  const q = query.trim().toLowerCase();
  const shown = SORTED.filter((t) => `${t.term} ${t.text}`.toLowerCase().includes(q));
  const letters = [...new Set(shown.map((t) => t.term[0].toUpperCase()))];

  return (
    <div className="mx-auto w-full max-w-[960px] space-y-6 pb-10">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}>
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f1cd76]">Glossary</p>
        <h1 className="mt-2 font-serif text-[42px] font-medium leading-[1.04] tracking-tight md:text-[52px]">
          Chess words, <em className="text-[#f1cd76]">explained</em>.
        </h1>
        <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-muted">
          {GLOSSARY.length} terms in plain English. Tap Practise to train any tactic with real puzzles.
        </p>
      </motion.div>

      <div className="sticky top-2 z-10 space-y-3">
        <label className="glass flex h-12 items-center gap-2.5 rounded-2xl px-4">
          <MagnifyingGlass size={18} className="shrink-0 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a word: pin, zugzwang, en passant…"
            aria-label="Search the glossary"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
          />
        </label>
        <nav aria-label="Jump to letter" className="flex flex-wrap gap-1">
          {letters.map((l) => (
            <a key={l} href={`#letter-${l}`} className="pressable grid h-8 w-8 place-items-center rounded-lg bg-surface-2 text-[13px] font-semibold text-muted hover:text-text">
              {l}
            </a>
          ))}
        </nav>
      </div>

      {letters.map((l) => (
        <section key={l} id={`letter-${l}`} className="scroll-mt-32">
          <h2 className="mb-3 font-serif text-[28px] font-medium text-[#f1cd76]">{l}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {shown
              .filter((t) => t.term[0].toUpperCase() === l)
              .map((t) => (
                <article key={t.term} className="glass flex flex-col rounded-2xl p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-[17px] font-semibold tracking-tight">{t.term}</h3>
                    {voice.supported && (
                      <button
                        type="button"
                        onClick={() => speak(`${t.term}. ${t.text}`)}
                        aria-label={`Hear Kibby explain ${t.term}`}
                        className="pressable grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-2 text-muted hover:text-text"
                      >
                        <SpeakerHigh size={15} weight="fill" />
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{t.text}</p>
                  {t.theme && (
                    <Link href={`/puzzles/${t.theme}`} className="mt-3 inline-flex items-center gap-1.5 self-start text-[13px] font-semibold text-[#f1cd76]">
                      Practise <ArrowRight size={14} weight="bold" />
                    </Link>
                  )}
                </article>
              ))}
          </div>
        </section>
      ))}

      {shown.length === 0 && (
        <p className="rounded-2xl bg-surface-2 px-5 py-10 text-center text-[14px] text-muted">
          Nothing matches &ldquo;{query}&rdquo;. Try a shorter word.
        </p>
      )}
    </div>
  );
}
