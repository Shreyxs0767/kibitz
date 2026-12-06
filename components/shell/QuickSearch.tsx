"use client";

import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowsLeftRight,
  BookOpen,
  CalendarStar,
  Crown,
  House,
  Lightning,
  MagnifyingGlass,
  Notebook,
  PuzzlePiece,
  Shuffle,
  Timer,
  UserCircle,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { BotAvatar } from "@/components/play/BotAvatar";
import { ink, TONES, type Tone } from "@/components/ui/FeatureIcon";
import { BOTS, type Bot } from "@/lib/engine/bots";
import { GLOSSARY } from "@/lib/learn/glossary";
import { THEMES } from "@/lib/puzzles/lichess";
import { PawnIcon } from "./PawnIcon";

interface Item {
  group: "Go to" | "Puzzles" | "Bots" | "Chess words";
  label: string;
  hint: string;
  href: string;
  bot?: Bot;
  icon?: ComponentType<{ size?: number; weight?: "fill"; className?: string }>;
  tone?: Tone;
}

const PAGES: Item[] = (
  [
    ["Home", "Your dashboard", "/home", House, "gold"],
    ["Review a game", "Import from Chess.com, Lichess or PGN", "/review", MagnifyingGlass, "blue"],
    ["Play a bot", "17 bots from 250 to 3000", "/play", PawnIcon, "green"],
    ["Puzzles", "All puzzle modes", "/puzzles", PuzzlePiece, "orange"],
    ["Daily puzzle", "Today's puzzle", "/puzzles/daily", CalendarStar, "gold"],
    ["Puzzle Dash", "Three minutes on the clock", "/puzzles/dash", Lightning, "orange"],
    ["My mistakes", "Puzzles from your own games", "/puzzles/mistakes", PuzzlePiece, "red"],
    ["Smart Shuffle", "Puzzles picked from your weak spots, 3 lives", "/puzzles/smart", Shuffle, "violet"],
    ["Smart Dash", "Two minutes on your weak spots", "/puzzles/smart-dash", Timer, "orange"],
    ["Learn", "Openings, classics, glossary", "/learn", BookOpen, "teal"],
    ["Openings explorer", "What masters play", "/learn/openings", BookOpen, "blue"],
    ["Classic games", "Famous games, fully reviewed", "/learn/classics", Crown, "violet"],
    ["Chess glossary", "Chess words in plain English", "/learn/glossary", Notebook, "orange"],
    ["Rating converter", "Chess.com, Lichess and FIDE", "/learn/ratings", ArrowsLeftRight, "teal"],
    ["Profile and settings", "Your stats, sign in and data", "/profile", UserCircle, "gold"],
  ] as const
).map(([label, hint, href, icon, tone]) => ({ group: "Go to", label, hint, href, icon, tone }));

const ALL: Item[] = [
  ...PAGES,
  ...THEMES.filter((t) => t.group).map(
    (t): Item => ({ group: "Puzzles", label: t.name, hint: t.blurb, href: `/puzzles/${t.id}`, icon: PuzzlePiece, tone: "orange" }),
  ),
  ...BOTS.map((b): Item => ({ group: "Bots", label: b.name, hint: `${b.rating} · ${b.blurb}`, href: `/play?bot=${b.id}`, bot: b })),
  ...GLOSSARY.map(
    (g): Item => ({ group: "Chess words", label: g.term, hint: g.text, href: `/learn/glossary#letter-${g.term[0].toUpperCase()}`, icon: Notebook, tone: "teal" }),
  ),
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
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 light:bg-[rgb(60_45_25/0.2)] px-4 pt-[12vh] backdrop-blur-sm"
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
            className="glass relative w-full max-w-[600px] overflow-hidden rounded-[24px] shadow-[0_40px_80px_-20px_rgb(0_0_0/0.7)]"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            <span aria-hidden className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[rgb(241_205_118/0.5)] to-transparent" />
            <label className="flex h-16 items-center gap-3 border-b border-line px-5">
              <MagnifyingGlass size={20} weight="bold" className="shrink-0 text-gold" />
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
              <kbd className="hidden rounded-lg bg-surface-2 px-2 py-1 font-mono text-[11px] text-faint shadow-[inset_0_-2px_0_var(--line)] sm:block">Esc</kbd>
            </label>
            <div ref={list} id="quick-results" role="listbox" className="quiet-scroll max-h-[min(60vh,440px)] overflow-y-auto p-2">
              {results.length === 0 && <p className="px-3 py-8 text-center text-[14px] text-muted">Nothing found for &ldquo;{query}&rdquo;.</p>}
              {results.map((item, i) => (
                <div key={`${item.group}-${item.href}-${item.label}`}>
                  {(i === 0 || results[i - 1].group !== item.group) && (
                    <p className="px-3 pb-1.5 pt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">{item.group}</p>
                  )}
                  <button
                    type="button"
                    id={`qs-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={i === index}
                    onMouseMove={() => setIndex(i)}
                    onClick={() => go(item)}
                    className="relative flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left"
                  >
                    {i === index && (
                      <motion.span
                        layoutId="qs-pill"
                        className="absolute inset-0 rounded-2xl bg-surface-2 shadow-[inset_0_1px_0_var(--highlight),0_0_0_1px_rgb(241_205_118/0.22)]"
                        transition={{ type: "spring", duration: 0.25, bounce: 0.1 }}
                      />
                    )}
                    {item.bot ? <BotAvatar bot={item.bot} size={36} className="relative z-[1]" /> : <Tile item={item} on={i === index} />}
                    <span className="relative z-[1] min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-medium">{item.label}</span>
                      <span className="block truncate text-[12.5px] text-muted">{item.hint}</span>
                    </span>
                    {i === index && <ArrowRight size={15} weight="bold" className="relative z-[1] shrink-0 text-gold" />}
                  </button>
                </div>
              ))}
            </div>
            <div className="hidden items-center gap-4 border-t border-line px-5 py-2.5 text-[12px] text-faint sm:flex">
              <span className="flex items-center gap-1.5">
                <Key>
                  <ArrowUp size={11} weight="bold" />
                </Key>
                <Key>
                  <ArrowDown size={11} weight="bold" />
                </Key>
                to move
              </span>
              <span className="flex items-center gap-1.5">
                <Key>↵</Key> to open
              </span>
              <span className="ml-auto">
                {results.length} result{results.length === 1 ? "" : "s"}
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="grid h-5 min-w-5 place-items-center rounded-md bg-surface-2 px-1 font-mono text-[11px] shadow-[inset_0_-2px_0_var(--line)]">{children}</kbd>;
}

/** The result's icon: tinted in its colour, glossy when the row is selected (like the sidebar). */
function Tile({ item, on }: { item: Item; on: boolean }) {
  const Icon = item.icon ?? MagnifyingGlass;
  const [light, dark] = TONES[item.tone ?? "gold"];
  return (
    <span
      aria-hidden
      className="relative z-[1] grid h-9 w-9 shrink-0 place-items-center rounded-[11px]"
      style={
        on
          ? { background: `linear-gradient(155deg, ${light}, ${dark} 80%)`, boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.5), 0 8px 16px -8px ${dark}` }
          : { background: "var(--surface-2)", color: ink(light, dark) }
      }
    >
      <Icon size={18} weight="fill" className={on ? "text-white drop-shadow-[0_1px_1px_rgb(0_0_0/0.3)]" : ""} />
    </span>
  );
}
