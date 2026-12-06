"use client";

import { FileArrowUp } from "@phosphor-icons/react";
import { LayoutGroup, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Color } from "@/lib/analysis/types";
import { chessComPager, type GamePager } from "@/lib/import/chesscom";
import { fetchLichessGame, lichessPager, parseLichessInput } from "@/lib/import/lichess";
import { splitPgn, summariseFromPgn } from "@/lib/import/pgnFile";
import { ImportError, type GameSummary } from "@/lib/import/types";
import { useBotGames, type BotGame } from "@/lib/profile";
import { GameList, GameListSkeleton } from "./GameList";

type Tab = "chesscom" | "lichess" | "pgn" | "bots";
const TABS: { id: Tab; label: string }[] = [
  { id: "chesscom", label: "Chess.com" },
  { id: "lichess", label: "Lichess" },
  { id: "bots", label: "Bot games" },
  { id: "pgn", label: "PGN" },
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
  "w-full rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-[15px] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)]";
const primaryClass =
  "pressable shrink-0 rounded-xl bg-primary px-4 py-2.5 text-[15px] font-semibold text-primary-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_10px_24px_-10px_var(--primary)] hover:bg-primary-hover disabled:opacity-40 disabled:shadow-none";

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
  const botGames = useBotGames();
  const ccInput = useRef<HTMLInputElement>(null);
  const liInput = useRef<HTMLInputElement>(null);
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

  // Fill in the names used last time (uncontrolled inputs, so no re-render)
  useEffect(() => {
    const saved = loadNames();
    if (ccInput.current && saved.chesscom) ccInput.current.value = saved.chesscom;
    if (liInput.current && saved.lichess) liInput.current.value = saved.lichess;
    return () => request.current?.abort();
  }, []);

  function switchTab(t: Tab) {
    request.current?.abort();
    setTab(t);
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
    const name = ccInput.current?.value.trim() ?? "";
    if (!name) return;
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
    const text = liInput.current?.value ?? "";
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
      const more = lichessPager(parsed.name);
      const games = await more.next(PAGE, signal);
      if (games.length === 0) throw new ImportError(`${parsed.name} has no finished standard games on Lichess yet.`);
      saveName("lichess", parsed.name);
      setList({ games, username: parsed.name, more });
    });
  }

  function reviewText(text: string, source: "paste" | "file") {
    const games = splitPgn(text);
    if (games.length === 0) {
      setError(
        source === "file"
          ? "That file has no chess games in it."
          : text.trim()
            ? "That doesn't look like a chess game. Check that the whole PGN was copied."
            : "Paste a game first.",
      );
      return;
    }
    if (games.length === 1) {
      onReview(games[0], null);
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
        <div className="flex rounded-xl bg-surface-2 p-1" role="tablist" aria-label="Where is your game?">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="import-panel"
              onClick={() => switchTab(t.id)}
              className={`relative flex-1 rounded-lg py-2 text-[14px] font-semibold transition-colors duration-150 ${
                tab === t.id ? "text-text" : "text-muted hover:text-text"
              }`}
            >
              {tab === t.id && (
                <motion.span
                  layoutId="import-pill"
                  className="absolute inset-0 rounded-lg bg-surface-3 shadow-[inset_0_1px_0_var(--highlight),0_2px_6px_-2px_rgb(0_0_0/0.4)]"
                  transition={{ type: "spring", duration: 0.32, bounce: 0.12 }}
                />
              )}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
      </LayoutGroup>

      <div id="import-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="space-y-3">
        {tab === "chesscom" && (
          <form onSubmit={findChessCom} className="flex flex-col gap-2">
            <label htmlFor="cc-name" className="text-[14px] font-semibold">
              Chess.com username
            </label>
            <div className="flex gap-2">
              <input
                ref={ccInput}
                id="cc-name"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="e.g. MagnusCarlsen"
                className={inputClass}
                aria-describedby="import-help"
              />
              <button type="submit" disabled={loading} className={primaryClass}>
                Find games
              </button>
            </div>
            <p id="import-help" className="text-[13px] text-faint">
              Your recent games show up here. Pick one to review.
            </p>
          </form>
        )}

        {tab === "lichess" && (
          <form onSubmit={openLichess} className="flex flex-col gap-2">
            <label htmlFor="li-name" className="text-[14px] font-semibold">
              Lichess game link or username
            </label>
            <div className="flex gap-2">
              <input
                ref={liInput}
                id="li-name"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="lichess.org/AbCd1234 or a username"
                className={inputClass}
                aria-describedby="import-help"
              />
              <button type="submit" disabled={loading} className={primaryClass}>
                Open
              </button>
            </div>
            <p id="import-help" className="text-[13px] text-faint">
              A game link opens that game. A username lists their recent games.
            </p>
          </form>
        )}

        {tab === "bots" &&
          (botGames.length ? (
            <div className="space-y-2">
              <p className="text-[13px] text-muted">
                {botGames.length} game{botGames.length === 1 ? "" : "s"} against Kibitz bots, saved on this device. Pick one to review.
              </p>
              <GameList games={botGames} sideOf={(g) => (g as BotGame).side} onPick={(g, side) => onReview(g.pgn, side)} />
            </div>
          ) : (
            <p className="rounded-xl bg-surface-2 px-4 py-6 text-center text-[14px] text-muted">
              Games you finish against a bot on the Play page are saved here, ready to review.
            </p>
          ))}

        {tab === "pgn" && (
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
              onChange={(e) => setPgn(e.target.value)}
              rows={5}
              placeholder={'[White "…"]\n[Black "…"]\n\n1. e4 e5 2. Nf3 …'}
              className={`${inputClass} resize-y font-mono text-[13px] leading-relaxed`}
              aria-describedby="import-help"
            />
            <p id="import-help" className="text-[13px] text-faint">
              Or upload a .pgn file. You can also drop one onto this card.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="submit" disabled={!pgn.trim()} className={primaryClass}>
                Review game
              </button>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="pressable inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-[15px] font-medium text-muted hover:bg-surface-2 hover:text-text"
              >
                <FileArrowUp size={18} />
                Upload .pgn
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
            </div>
          </form>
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
              <GameList games={list.games} username={list.username} onPick={(g, side) => onReview(g.pgn, side)} />
              {list.more && !list.more.done() && (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="pressable w-full rounded-xl border border-line py-2.5 text-[14px] font-semibold text-muted hover:bg-surface-2 hover:text-text disabled:opacity-60"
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
