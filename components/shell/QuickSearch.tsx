"use client";

import { ArrowRight, MagnifyingGlass } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BotAvatar } from "@/components/play/BotAvatar";
import { BOTS, type Bot } from "@/lib/engine/bots";
import { GLOSSARY } from "@/lib/learn/glossary";
import { THEMES } from "@/lib/puzzles/lichess";

interface Item {
  group: "Go to" | "Puzzles" | "Bots" | "Chess words";
  label: string;
  hint: string;
  href: string;
  bot?: Bot;
}

const PAGES: Item[] = [
  ["Home", "Your dashboard", "/home"],
  ["Review a game", "Import from Chess.com, Lichess or PGN", "/review"],
  ["Play a bot", "17 bots from 250 to 3000", "/play"],
  ["Puzzles", "All puzzle modes", "/puzzles"],
  ["Daily puzzle", "Today's puzzle", "/puzzles/daily"],
  ["Puzzle Dash", "Three minutes on the clock", "/puzzles/dash"],
  ["My mistakes", "Puzzles from your own games", "/puzzles/mistakes"],
  ["Smart Shuffle", "Puzzles picked from your weak spots, 3 lives", "/puzzles/smart"],
  ["Smart Dash", "Two minutes on your weak spots", "/puzzles/smart-dash"],
  ["Learn", "Openings, classics, glossary", "/learn"],
  ["Openings explorer", "What masters play", "/learn/openings"],
  ["Classic games", "Famous games, fully reviewed", "/learn/classics"],
  ["Chess glossary", "Chess words in plain English", "/learn/glossary"],
  ["Rating converter", "Chess.com, Lichess and FIDE", "/learn/ratings"],
  ["Profile and settings", "Your stats, sign in and data", "/profile"],
].map(([label, hint, href]) => ({ group: "Go to", label, hint, href }));

const ALL: Item[] = [
  ...PAGES,
  ...THEMES.filter((t) => t.group).map((t): Item => ({ group: "Puzzles", label: t.name, hint: t.blurb, href: `/puzzles/${t.id}` })),
  ...BOTS.map((b): Item => ({ group: "Bots", label: b.name, hint: `${b.rating} · ${b.blurb}`, href: `/play?bot=${b.id}`, bot: b })),
  ...GLOSSARY.map((g): Item => ({ group: "Chess words", label: g.term, hint: g.text, href: `/learn/glossary#letter-${g.term[0].toUpperCase()}` })),
];

/** Opens the quick search from anywhere (sidebar button, top bar, ⌘K). */
export const openQuickSearch = () => window.dispatchEvent(new Event("kibitz-search"));

/** ⌘K search: jump to any page, puzzle theme, bot or chess word. */
export function QuickSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = () => {
      setQuery("");
      setIndex(0);
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable]");
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("kibitz-search", show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("kibitz-search", show);
    };
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PAGES;
    // Names that start with the query come first, then any match in the description
    const starts = ALL.filter((i) => i.label.toLowerCase().startsWith(q));
    const rest = ALL.filter((i) => !starts.includes(i) && `${i.label} ${i.hint}`.toLowerCase().includes(q));
    return [...starts, ...rest].slice(0, 40);
  }, [query]);

  useEffect(() => {
    list.current?.querySelector(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  const go = (item: Item | undefined) => {
    if (!item) return;
    setOpen(false);
    router.push(item.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") setIndex((i) => Math.min(results.length - 1, i + 1));
    else if (e.key === "ArrowUp") setIndex((i) => Math.max(0, i - 1));
    else if (e.key === "Enter") go(results[index]);
    else if (e.key === "Escape") setOpen(false);
    else return;
    e.preventDefault();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search Kibitz"
            className="w-full max-w-[600px] overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_40px_80px_-20px_rgb(0_0_0/0.7)]"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            <label className="flex h-14 items-center gap-3 border-b border-line px-4">
              <MagnifyingGlass size={20} className="shrink-0 text-[#f1cd76]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setIndex(0);
                }}
                onKeyDown={onKeyDown}
                placeholder="Search pages, puzzles, bots, chess words…"
                aria-label="Search"
                aria-controls="quick-results"
                aria-activedescendant={results[index] ? `qs-${index}` : undefined}
                className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-faint"
              />
              <kbd className="hidden rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-faint sm:block">Esc</kbd>
            </label>
            <div ref={list} id="quick-results" role="listbox" className="max-h-[min(60vh,440px)] overflow-y-auto p-2">
              {results.length === 0 && <p className="px-3 py-8 text-center text-[14px] text-muted">Nothing found for &ldquo;{query}&rdquo;.</p>}
              {results.map((item, i) => (
                <div key={`${item.group}-${item.href}-${item.label}`}>
                  {(i === 0 || results[i - 1].group !== item.group) && (
                    <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">{item.group}</p>
                  )}
                  <button
                    type="button"
                    id={`qs-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={i === index}
                    onMouseMove={() => setIndex(i)}
                    onClick={() => go(item)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${i === index ? "bg-surface-2" : ""}`}
                  >
                    {item.bot ? (
                      <BotAvatar bot={item.bot} size={30} round />
                    ) : (
                      <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-surface-2 text-[13px] font-semibold text-[#f1cd76]">
                        {item.label[0]}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-medium">{item.label}</span>
                      <span className="block truncate text-[12.5px] text-muted">{item.hint}</span>
                    </span>
                    {i === index && <ArrowRight size={15} weight="bold" className="shrink-0 text-[#f1cd76]" />}
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
