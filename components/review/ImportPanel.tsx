"use client";

import { ArrowRight, CircleCheck as CheckCircle, FileUp as FileArrowUp, FileText, Link as LinkSimple, Bot as Robot, User } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { BotAvatar } from "@/components/play/BotAvatar";
import { KnightGlyph, PawnIcon } from "@/components/shell/PawnIcon";
import { ink, tile, TONES, type Tone } from "@/components/ui/FeatureIcon";
import { BOTS } from "@/lib/engine/bots";
import type { Color } from "@/lib/analysis/types";
import { chessComPager, type GamePager } from "@/lib/import/chesscom";
import { fetchLichessGame, lichessPager, parseLichessInput } from "@/lib/import/lichess";
import { checkPgn, describeGame, DRAFT_KEY, type GameFacts } from "@/lib/import/pgnCheck";
import { summariseFromPgn } from "@/lib/import/pgnFile";
import { play } from "@/lib/sound";
import { colorOf, ImportError, type GameSummary } from "@/lib/import/types";
import { profileStore, useBotGames, useProfile, type BotGame } from "@/lib/profile";
import { GameConfirm } from "./GameConfirm";
import { useGameFilters } from "./GameFilters";
import { GameList, GameListSkeleton } from "./GameList";

type Tab = "pgn" | "upload" | "chesscom" | "lichess" | "bots";
type Glyph = ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
const TABS: { id: Tab; label: string; icon: Glyph; tone: Tone }[] = [
  { id: "chesscom", label: "Chess.com", icon: PawnIcon, tone: "green" },
  { id: "lichess", label: "Lichess", icon: KnightGlyph, tone: "blue" },
  { id: "pgn", label: "Paste PGN", icon: FileText, tone: "gold" },
  { id: "upload", label: "Upload PGN", icon: FileArrowUp, tone: "teal" },
  { id: "bots", label: "Bot games", icon: Robot, tone: "orange" },
];
const PAGE = 50;

const STORE = "kibitz-import";
const MAX_FILE = 5 * 1024 * 1024;

function loadNames(): { chesscom?: string; lichess?: string } {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "{}");
  } catch {
    return {};
  }
}
function saveName(site: "chesscom" | "lichess", name: string) {
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...loadNames(), [site]: name }));
  } catch {
    // Private mode or storage blocked: nothing to remember
  }
}

type List = { games: GameSummary[]; username?: string; note?: string; more?: GamePager };

// Kept for this visit, so "New game" brings back the list you were picking from
const memory: { tab: Tab; list: List | null } = { tab: "chesscom", list: null };

const inputClass =
  "h-12 w-full panel bg-surface-2 pl-11 pr-3.5 text-[15px] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint focus:border-accent focus:";
const primaryClass = "btn btn-primary h-12 shrink-0 px-5 text-[15px]";
const fieldIcon = "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-faint";

/**
 * Where a game comes from: a Chess.com username, a Lichess link or username,
 * or a pasted / uploaded PGN. Calls `onReview` with the chosen game.
 */
export function ImportPanel({
  onReview,
  error: outerError,
  children,
}: {
  onReview: (pgn: string, side: Color | null) => void;
  error?: string;
  children?: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(memory.tab);
  const [list, setList] = useState<List | null>(memory.list);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pgn, setPgn] = useState("");
  const [dragging, setDragging] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // A pasted or uploaded game waiting for "Analyze this game"
  const [confirm, setConfirm] = useState<{ pgn: string; facts: GameFacts } | null>(null);
  const botGames = useBotGames();
  // The username boxes start with your linked account (else the name you used last), and follow the
  // profile: it can change after this page first appeared (linked on Home, or synced from your other device)
  const profile = useProfile();
  const [names, setNames] = useState({ chesscom: "", lichess: "" });
  const [shownLinks, setShownLinks] = useState<{ chesscom?: string; lichess?: string }>({});
  if (shownLinks.chesscom !== profile.chesscom || shownLinks.lichess !== profile.lichess) {
    setShownLinks({ chesscom: profile.chesscom, lichess: profile.lichess });
    setNames((n) => ({
      chesscom: profile.chesscom || n.chesscom || loadNames().chesscom || "",
      lichess: profile.lichess || n.lichess || loadNames().lichess || "",
    }));
  }
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const results = useRef<HTMLDivElement>(null);

  // Bring freshly loaded games into view (they often land below the fold)
  useEffect(() => {
    if (!list || !results.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    results.current.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [list]);

  useEffect(() => {
    memory.tab = tab;
    memory.list = list;
  }, [tab, list]);

  useEffect(() => {
    // ?from=chesscom (links from the home page) opens that tab; a saved draft refills the PGN box
    const from = new URLSearchParams(location.search).get("from");
    const draft = localStorage.getItem(DRAFT_KEY);
    /* eslint-disable react-hooks/set-state-in-effect -- reads browser-only state once, after hydration */
    // A linked account (from onboarding or the profile) beats an old draft: its games show straight away, once per visit
    const { chesscom, lichess } = profileStore.get();
    const linked = !!(chesscom || lichess);
    if (TABS.some((t) => t.id === from)) setTab(from as Tab);
    else if (draft && !linked) setTab("pgn");
    if (draft) setPgn(draft);
    /* eslint-enable react-hooks/set-state-in-effect */
    if (!from && !memory.list && linked) {
      if (chesscom) {
        loadChessCom(chesscom);
      } else if (lichess) {
        setTab("lichess");
        loadLichessUser(lichess);
      }
    }
    return () => request.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount
  }, []);

  function switchTab(t: Tab) {
    request.current?.abort();
    setTab(t);
    setConfirm(null);
    setList(null);
    setError(null);
    setLoading(false);
  }

  async function run(task: (signal: AbortSignal) => Promise<void>) {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    setLoading(true);
    setError(null);
    setList(null);
    try {
      await task(ctrl.signal);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(e instanceof ImportError ? e.message : "Something went wrong loading those games. Try again.");
    } finally {
      if (request.current === ctrl) setLoading(false);
    }
  }

  function findChessCom(e: React.FormEvent) {
    e.preventDefault();
    const name = names.chesscom.trim();
    if (name) loadChessCom(name);
  }

  function loadChessCom(name: string) {
    run(async (signal) => {
      const more = await chessComPager(name, { signal });
      const games = await more.next(PAGE, signal);
      if (games.length === 0) throw new ImportError(`No standard chess games from ${name} on Chess.com yet.`);
      saveName("chesscom", name);
      setList({ games, username: name, more });
    });
  }

  /** The next, older batch of games for the player in the list. */
  async function loadMore() {
    const more = list?.more;
    if (!more || loadingMore) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    setLoadingMore(true);
    setError(null);
    try {
      const older = await more.next(PAGE, ctrl.signal);
      setList((l) => l && { ...l, games: [...l.games, ...older.filter((g) => !l.games.some((x) => x.id === g.id))] });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError(e instanceof ImportError ? e.message : "Couldn't load older games. Try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  function openLichess(e: React.FormEvent) {
    e.preventDefault();
    const text = names.lichess;
    const parsed = parseLichessInput(text);
    if (!parsed) {
      setError("Paste a Lichess game link (like lichess.org/AbCd1234) or type a username.");
      return;
    }
    run(async (signal) => {
      if (parsed.kind === "game") {
        const game = await fetchLichessGame(parsed.id, { signal });
        // A 12-character link is the player's own link, ending in /black when they had Black
        onReview(game.pgn, /\/black\b/.test(text) ? "b" : null);
        return;
      }
      await lichessGames(parsed.name, signal);
    });
  }

  async function lichessGames(name: string, signal: AbortSignal) {
    const more = lichessPager(name);
    const games = await more.next(PAGE, signal);
    if (games.length === 0) throw new ImportError(`${name} has no finished standard games on Lichess yet.`);
    saveName("lichess", name);
    setList({ games, username: name, more });
  }

  const loadLichessUser = (name: string) => run((signal) => lichessGames(name, signal));

  /** Shows "Game detected" for one game, or a friendly error if its moves don't make sense. */
  function confirmGame(pgn: string) {
    try {
      setConfirm({ pgn, facts: describeGame(pgn) });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function reviewText(text: string, source: "paste" | "file") {
    const check = checkPgn(text, source);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    const games = check.games;
    if (games.length === 1) {
      confirmGame(games[0]);
      return;
    }
    setError(null);
    setList({ games: games.map(summariseFromPgn), note: `${games.length} games found. Pick one to review.` });
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    switchTab("pgn");
    if (file.size > MAX_FILE) {
      setError("That file is over 5 MB. Try a smaller PGN file.");
      return;
    }
    const text = await file.text();
    setPgn(text.length < 20000 ? text : "");
    reviewText(text, "file");
  }

  const shownError = error ?? outerError;

  return (
    <div
      className="relative space-y-5"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        readFile(e.dataTransfer.files[0]);
      }}
    >
      <LayoutGroup id="import-tabs">
        <div className="grid grid-cols-3 gap-1.5 rounded-xl sm:grid-cols-5 bg-surface-2 p-1.5" role="tablist" aria-label="Where is your game?">
          {TABS.map((t) => {
            const on = tab === t.id;
            const [light, dark] = TONES[t.tone];
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={on}
                aria-controls="import-panel"
                onClick={() => (tab !== t.id && play("click"), switchTab(t.id))}
                className={`group relative flex flex-col items-center gap-1.5 rounded-xl px-1 pb-2 pt-2.5 text-[12.5px] font-semibold transition-colors duration-150 sm:text-[13.5px] ${
                  on ? "text-text" : "text-muted hover:text-text"
                }`}
              >
                {on && (
                  <motion.span
                    layoutId="import-pill"
                    className="absolute inset-0 rounded-xl bg-surface-3"
                    transition={{ type: "spring", duration: 0.32, bounce: 0.12 }}
                  />
                )}
                <span
                  aria-hidden
                  className="relative grid h-9 w-9 place-items-center rounded-[11px] transition-transform duration-300"
                  style={on ? tile(true) : { ...tile(false), color: ink(light, dark) }}
                >
                  <Icon size={19} />
                </span>
                <span className="relative text-center leading-tight">{t.label}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      <div id="import-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="space-y-3">
        {confirm && (
          <GameConfirm
            facts={confirm.facts}
            onBack={() => setConfirm(null)}
            onAnalyze={(side) => {
              localStorage.removeItem(DRAFT_KEY);
              onReview(confirm.pgn, side);
            }}
          />
        )}
        {!confirm && tab === "chesscom" && (
          <form onSubmit={findChessCom} className="flex flex-col gap-2">
            <label htmlFor="cc-name" className="text-[14px] font-semibold">
              Chess.com username
            </label>
            <div className="flex gap-2">
              <span className="relative flex-1">
              <User size={18} className={fieldIcon} />
              <input
                value={names.chesscom}
                onChange={(e) => setNames((n) => ({ ...n, chesscom: e.target.value }))}
                id="cc-name"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="e.g. MagnusCarlsen"
                className={inputClass}
                aria-describedby="import-help"
              />
              </span>
              <button type="submit" disabled={loading} className={primaryClass}>
                Find games
              </button>
            </div>
            <p id="import-help" className="text-[13px] text-faint">
              Your recent games show up here. Pick one to review.
            </p>
            <LinkedNote linked={profile.chesscom} value={names.chesscom} onUse={(name) => setNames((n) => ({ ...n, chesscom: name }))} />
          </form>
        )}

        {!confirm && tab === "lichess" && (
          <form onSubmit={openLichess} className="flex flex-col gap-2">
            <label htmlFor="li-name" className="text-[14px] font-semibold">
              Lichess game link or username
            </label>
            <div className="flex gap-2">
              <span className="relative flex-1">
              <LinkSimple size={18} className={fieldIcon} />
              <input
                value={names.lichess}
                onChange={(e) => setNames((n) => ({ ...n, lichess: e.target.value }))}
                id="li-name"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="lichess.org/AbCd1234 or a username"
                className={inputClass}
                aria-describedby="import-help"
              />
              </span>
              <button type="submit" disabled={loading} className={primaryClass}>
                Open
              </button>
            </div>
            <p id="import-help" className="text-[13px] text-faint">
              A game link opens that game. A username lists their recent games.
            </p>
            <LinkedNote linked={profile.lichess} value={names.lichess} onUse={(name) => setNames((n) => ({ ...n, lichess: name }))} />
          </form>
        )}

        {!confirm && tab === "bots" &&
          (botGames.length ? (
            <div className="space-y-2">
              <p className="text-[13px] text-muted">
                {botGames.length} game{botGames.length === 1 ? "" : "s"} against Kibitz bots, saved on this device. Pick one to review.
              </p>
              <GameList games={botGames} sideOf={(g) => (g as BotGame).side} onPick={(g, side) => onReview(g.pgn, side)} />
            </div>
          ) : (
            <div className="flex flex-col items-center rounded-xl border border-dashed border-line-strong bg-surface-2/50 px-5 py-6 text-center">
              <div className="flex -space-x-3">
                {[BOTS[1], BOTS[Math.floor(BOTS.length / 2)], BOTS[BOTS.length - 2]].map((b, i) => (
                  <BotAvatar key={b.id} bot={b} size={48} round className={`ring-4 ring-[var(--surface-2)] ${i === 1 ? "z-10 -translate-y-1.5" : ""}`} />
                ))}
              </div>
              <p className="mt-4 text-[17px] font-semibold">No bot games yet</p>
              <p className="mt-1 max-w-[36ch] text-[14px] leading-relaxed text-muted">
                Games you finish against a bot on the Play page are saved here, ready to review.
              </p>
              <Link href="/play" className="btn btn-ghost mt-4 h-10 px-4 text-[14px]">
                Play a bot <ArrowRight size={15} />
              </Link>
            </div>
          ))}

        {!confirm && tab === "pgn" && (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              reviewText(pgn, "paste");
            }}
          >
            <label htmlFor="pgn" className="text-[14px] font-semibold">
              Paste a PGN
            </label>
            <textarea
              id="pgn"
              value={pgn}
              onChange={(e) => {
                setPgn(e.target.value);
                try {
                  localStorage.setItem(DRAFT_KEY, e.target.value);
                } catch {}
              }}
              rows={5}
              placeholder={'[White "…"]\n[Black "…"]\n\n1. e4 e5 2. Nf3 …'}
              className="w-full resize-y panel bg-surface-2 px-4 py-3 font-mono text-[13px] leading-relaxed outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint focus:border-accent focus:"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="submit" disabled={!pgn.trim()} className={primaryClass}>
                Review game <ArrowRight size={17} />
              </button>
            </div>
          </form>
        )}

        {!confirm && tab === "upload" && (
          <>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="pressable group flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface-2/50 px-4 py-8 text-center hover:border-line-strong hover:bg-surface-2"
            >
              <FileArrowUp size={32} className="text-muted transition-transform duration-300 group-hover:-translate-y-0.5" />
              <span className="text-[15px] font-semibold">Choose a .pgn file</span>
              <span className="text-[13px] text-faint">Or drop it anywhere on this card. Files with many games let you pick one.</span>
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".pgn,.txt,application/x-chess-pgn,text/plain"
              className="hidden"
              onChange={(e) => {
                readFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </>
        )}

        <div aria-live="polite">
          {shownError && (
            <p role="alert" className="rounded-xl px-3 py-2 text-[13px]" style={{ color: "var(--l-blunder)", background: "color-mix(in srgb, var(--l-blunder) 10%, transparent)" }}>
              {shownError}
            </p>
          )}
          {loading && (
            <>
              <span className="sr-only">Loading games…</span>
              <GameListSkeleton />
            </>
          )}
          {list && (
            <div ref={results} className="scroll-mb-6 space-y-2">
              <p className="text-[13px] text-muted">
                {list.note ?? `${list.games.length} games${list.more?.done() ? ", that's all of them" : ", newest first"}. Pick one to review.`}
              </p>
              <FilteredList games={list.games} username={list.username} onPick={(g, side) => onReview(g.pgn, side)} />
              {list.more && !list.more.done() && (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="pressable w-full panel py-2.5 text-[14px] font-semibold text-muted hover:bg-surface-2 hover:text-text disabled:opacity-60"
                >
                  {loadingMore ? "Loading older games…" : "Load older games"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {children}

      {dragging && (
        <div className="pointer-events-none absolute -inset-2 grid place-items-center rounded-3xl border-2 border-dashed border-accent bg-bg/80 backdrop-blur-sm">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-accent">
            <FileArrowUp size={22} />
            Drop your .pgn file
          </p>
        </div>
      )}
    </div>
  );
}

/** The imported list with search, status, result and time-control filters above it. */
function FilteredList({ games, username, onPick }: { games: GameSummary[]; username?: string; onPick: (g: GameSummary, side: Color | null) => void }) {
  const filters = useGameFilters(games, (g) => colorOf(g, username));
  return (
    <>
      <div className="flex justify-end">{filters.button}</div>
      {filters.panel}
      <GameList games={filters.shown} username={username} onPick={onPick} />
    </>
  );
}

/** Under a username box: says the name is your linked account, or offers it back once you've typed another. */
function LinkedNote({ linked, value, onUse }: { linked?: string; value: string; onUse: (name: string) => void }) {
  if (!linked) return null;
  return value.trim().toLowerCase() === linked.toLowerCase() ? (
    <p className="flex items-center gap-1.5 text-[13px] text-muted">
      <CheckCircle size={15} className="text-accent" aria-hidden /> Your linked account
    </p>
  ) : (
    <button type="button" onClick={() => onUse(linked)} className="self-start text-[13px] font-medium text-accent hover:underline">
      Use my account ({linked})
    </button>
  );
}
