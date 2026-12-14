"use client";

import { RotateCcw as ArrowCounterClockwise, ArrowLeft, ArrowRight, ArrowDownUp as ArrowsDownUp, ChevronsLeft as CaretDoubleLeft, ChevronsRight as CaretDoubleRight, ChevronLeft as CaretLeft, ChevronRight as CaretRight, Check, Box as Cube, Crown, Flag, Flame, Bot as Robot, Shuffle, Sprout, TrendingUp } from "lucide-react";
import { toneVar, type Tone } from "@/components/ui/FeatureIcon";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Board } from "@/components/board/Board";
import { MiniBoard } from "@/components/board/MiniBoard";
import { PawnPairIcon } from "@/components/shell/PawnIcon";
import { START_FEN, useChessGame } from "@/hooks/useChessGame";
import { materialOf } from "@/lib/analysis/material";
import type { Color } from "@/lib/analysis/types";
import { checkedKing, type PieceType } from "@/lib/board/pieces";
import { StockfishEngine } from "@/lib/engine/engine";
import { Chess } from "chess.js";
import { useBoardPrefs } from "@/lib/boardPrefs";
import { BOTS, chooseMove, LEVELS, type Bot } from "@/lib/engine/bots";
import { BotAvatar } from "./BotAvatar";

export { BotAvatar };
import { queueReview } from "@/lib/handoff";
import { NO_SCORE, profileStore, recordBotGame, useStats } from "@/lib/profile";
import { play } from "@/lib/sound";

type Mode = "bot" | "pass";
type Side = Color | "random";
/** Names for the two players in pass and play (blank = "White" / "Black"). */
type Players = Record<Color, string>;
interface Result {
  winner: Color | null;
  reason: string;
}

/** A bot's face: its gradient, initial and a glossy highlight. */
function myName() {
  const p = profileStore.get();
  return p.displayName || p.chesscom || p.lichess || "You";
}

export function PlayApp({ initialBot }: { initialBot?: string }) {
  const [mode, setMode] = useState<Mode>("bot");
  const [bot, setBot] = useState<Bot>(() => BOTS.find((b) => b.id === initialBot) ?? BOTS[2]);
  const [side, setSide] = useState<Side>("w");
  const [players, setPlayers] = useState<Players>({ w: "", b: "" });
  const [match, setMatch] = useState<{ mode: Mode; bot: Bot; user: Color; players: Players; id: number } | null>(null);

  const start = () => {
    const user: Color = side === "random" ? (Math.random() < 0.5 ? "w" : "b") : side;
    play("start");
    setMatch({ mode, bot, user, players, id: Date.now() });
  };

  if (match) return <Game key={match.id} {...match} onRematch={start} onExit={() => setMatch(null)} />;
  return (
    <Setup mode={mode} setMode={setMode} bot={bot} setBot={setBot} side={side} setSide={setSide} players={players} setPlayers={setPlayers} onStart={start} />
  );
}

/* ------------------------------------------------------------------ setup */

/** Each tier's icon and colour (same order as LEVELS). */
const TIER_LOOK: [typeof Crown, Tone][] = [
  [Sprout, "green"],
  [TrendingUp, "blue"],
  [Flame, "orange"],
  [Crown, "red"],
];

/** Who each tier is for, in plain words (same order as LEVELS). */
const TIER_HINTS = [
  "Still learning the moves. Mistakes are welcome here.",
  "You know the rules and a few tricks.",
  "Club players who punish loose pieces.",
  "Titled-player strength. Bring your best.",
];

/** A player's nameplate at one end of the pass-and-play board. */
function Seat({ color, name }: { color: Color; name: string }) {
  return (
    <div className="flex items-center justify-center gap-2 text-[13px] font-semibold">
      <span className={`h-3.5 w-3.5 rounded-full border border-line-strong ${color === "w" ? "bg-[#f4f1ea]" : "bg-[#1d1f22]"}`} />
      <span className="max-w-[16ch] truncate">{name}</span>
      <span className="text-faint">· {color === "w" ? "White" : "Black"}</span>
    </div>
  );
}

function Setup({
  mode,
  setMode,
  bot,
  setBot,
  side,
  setSide,
  players,
  setPlayers,
  onStart,
}: {
  mode: Mode;
  setMode: (m: Mode) => void;
  bot: Bot;
  setBot: (b: Bot) => void;
  side: Side;
  setSide: (s: Side) => void;
  players: Players;
  setPlayers: (p: Players) => void;
  onStart: () => void;
}) {
  const stats = useStats();
  const tier = Math.max(0, LEVELS.findIndex((l) => bot.rating <= l.max));
  const strength = Math.max(1, Math.round(bot.rating / 300));
  const record = stats.bots[bot.id] ?? NO_SCORE;
  return (
    <div className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div className="min-w-0">
        <header className="hero">
          <h1 className="page-title">Play</h1>
          <p className="mt-1 max-w-[52ch] text-[15px] leading-relaxed text-muted">
            Seventeen bots, from someone who just learned the rules to full engine strength, or pass the device to a friend. Every game opens in a free review.
          </p>
        </header>

        <LayoutGroup>
          <div className="glass mt-6 inline-flex rounded-xl p-1" role="tablist">
            {(
              [
                { id: "bot", label: "Computer", icon: <Robot size={17} /> },
                { id: "pass", label: "Pass & play", icon: <PawnPairIcon size={19} /> },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={mode === m.id}
                onClick={() => (play("click"), setMode(m.id))}
                className={`relative inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-[14px] font-medium ${mode === m.id ? "text-text" : "text-muted hover:text-text"}`}
              >
                {mode === m.id && (
                  <motion.span layoutId="play-mode" className="absolute inset-0 rounded-md bg-surface-3" transition={{ type: "spring", duration: 0.35, bounce: 0.15 }} />
                )}
                <span className="relative grid place-items-center">{m.icon}</span>
                <span className="relative">{m.label}</span>
              </button>
            ))}
          </div>
        </LayoutGroup>

        {mode === "bot" ? (
          <div className="@container mt-6 space-y-8">
            {LEVELS.map((level, li) => {
              const min = li ? LEVELS[li - 1].max : 0;
              const group = BOTS.filter((b) => b.rating > min && b.rating <= level.max);
              return (
                <section key={level.name} style={toneVar(TIER_LOOK[li][1])}>
                  {/* Tier header: who it's for, and how hard, in plain words */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <div className="flex items-center gap-3">
                      <span className="icon-chip !h-10 !w-10">
                        {(() => {
                          const Icon = TIER_LOOK[li][0];
                          return <Icon size={19} />;
                        })()}
                      </span>
                      <div>
                        <h2 className="flex items-center gap-2.5 text-[22px] font-semibold tracking-[-0.02em] leading-none">
                          {level.name}
                          <span className="flex gap-1" aria-label={`Difficulty ${li + 1} of ${LEVELS.length}`}>
                            {LEVELS.map((_, k) => (
                              <span key={k} className={`h-2 w-2 rounded-full ${k <= li ? "bg-[var(--tone)]" : "bg-surface-3"}`} />
                            ))}
                          </span>
                        </h2>
                        <p className="mt-1.5 text-[13px] text-muted">{TIER_HINTS[li]}</p>
                      </div>
                    </div>
                    <span className="rounded-full px-2.5 py-1 font-mono text-[12px] text-[var(--tone)] [background:color-mix(in_srgb,var(--tone)_14%,transparent)]">
                      {group[0].rating}–{group.at(-1)!.rating}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-3">
                    {group.map((b, i) => {
                      const on = b.id === bot.id;
                      const score = stats.bots[b.id];
                      return (
                        <motion.button
                          key={b.id}
                          onClick={() => (play("click"), setBot(b))}
                          aria-pressed={on}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: li * 0.06 + i * 0.03, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                          whileTap={{ scale: 0.98 }}
                          className={`glass group relative flex items-start gap-3.5 overflow-hidden rounded-2xl p-3.5 text-left transition-colors ${
                            on ? "!border-[var(--tone)]" : "hover:!border-line-strong"
                          }`}
                          style={{
                            backgroundImage: `linear-gradient(120deg, color-mix(in srgb, ${b.colors[0]} ${on ? 26 : 12}%, transparent), transparent 65%)`,
                          }}
                        >
                          <BotAvatar
                            bot={b}
                            size={56}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-[15px] font-semibold">{b.name}</span>
                              <span className="shrink-0 font-mono text-[12px] tabular-nums text-faint">{b.rating}</span>
                              {on && (
                                <span className="ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--tone)] text-bg">
                                  <Check size={13} strokeWidth={3} />
                                </span>
                              )}
                            </span>
                            <span className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-muted">{b.blurb}</span>
                            {/* Strength, out of full engine strength */}
                            <span className="mt-2.5 flex items-center gap-2">
                              <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
                                <span
                                  className="block h-full rounded-full"
                                  style={{ width: `${Math.max(6, (b.rating / 3000) * 100)}%`, background: "var(--tone)" }}
                                />
                              </span>
                              {score && (
                                <span className="shrink-0 font-mono text-[11px] tabular-nums" aria-label={`Your score: ${score.won} won, ${score.drawn} drawn, ${score.lost} lost`}>
                                  <span className="text-[var(--l-best)]">{score.won}W</span> <span className="text-faint">{score.drawn}D</span>{" "}
                                  <span className="text-[var(--l-blunder)]">{score.lost}L</span>
                                </span>
                              )}
                            </span>
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
            className="glass tinted @container relative mt-6 overflow-hidden rounded-xl p-6 md:p-8"
            style={toneVar("teal")}
          >
            {/* Side by side only when the panel itself is wide enough */}
            <div className="relative grid items-center gap-8 @2xl:grid-cols-[minmax(0,1fr)_minmax(240px,320px)]">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold text-[var(--tone)] [background:color-mix(in_srgb,var(--tone)_14%,transparent)]">
                  Same device · No account needed
                </span>
                <h2 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] leading-[1.05]">Two players, one board.</h2>
                <p className="mt-2 max-w-[46ch] text-[14.5px] leading-relaxed text-muted">
                  Sitting with a friend and no chess set? Play right here, then let Kibby show you both who really played better.
                </p>
                <ol className="mt-6 space-y-3">
                  {(
                    [
                      ["White goes first", "Whoever has White makes the first move.", "blue"],
                      ["Pass the device", "After each move, hand it to the other player.", "violet"],
                      ["Review it together", "When the game ends, open the free review with one tap.", "green"],
                    ] as const
                  ).map(([title, body, tone], i) => (
                    <motion.li
                      key={title}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.15 + i * 0.08, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                      className="flex items-start gap-3"
                    >
                      <span
                        className="icon-chip !h-8 !w-8 !rounded-full font-mono text-[13px] font-semibold"
                        style={toneVar(tone)}
                      >
                        {i + 1}
                      </span>
                      <span>
                        <span className="block text-[15px] font-semibold leading-tight">{title}</span>
                        <span className="block text-[13px] text-muted">{body}</span>
                      </span>
                    </motion.li>
                  ))}
                </ol>
              </div>

              {/* The board at an angle, with a name at each end */}
              <div className="mx-auto w-full max-w-[320px]">
                <Seat color="b" name={players.b || "Player 2"} />
                <div className="my-2">
                  <div className="rounded-[10px] p-[4px]" style={{ background: "var(--board-frame)" }}>
                    <MiniBoard fen={START_FEN} />
                  </div>
                </div>
                <Seat color="w" name={players.w || "Player 1"} />
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Selected opponent */}
      <aside className="glass sticky top-6 overflow-hidden rounded-xl" style={toneVar(mode === "bot" ? TIER_LOOK[tier][1] : "teal")}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode === "bot" ? bot.id : "pass"}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          >
            {mode === "bot" ? (
              <>
                {/* A banner in the bot's own colours, with a faint chessboard in it */}
                <div
                  className="relative h-24 border-b border-line bg-surface-2"
                  style={{
                    backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${bot.colors[0]} 45%, transparent), color-mix(in srgb, ${bot.colors[1]} 30%, transparent))`,
                  }}
                >
                  <span className="absolute left-4 top-4 flex items-center gap-1.5 text-[12px] text-muted">
                    {LEVELS[tier].name}
                    <span className="flex gap-0.5">
                      {LEVELS.map((_, k) => (
                        <span key={k} className={`h-1.5 w-1.5 rounded-full ${k <= tier ? "bg-text" : "bg-text/25"}`} />
                      ))}
                    </span>
                  </span>
                  <span className="absolute right-4 top-4 font-mono text-[13px] text-muted">
                    {bot.rating}
                  </span>
                </div>
                <div className="relative -mt-10 flex flex-col items-center px-6 text-center">
                  <BotAvatar bot={bot} size={80} className="ring-4 ring-[var(--surface)]" />
                  <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.02em] leading-none">{bot.name}</h2>
                  <p className="mt-2.5 max-w-[32ch] text-[14px] leading-relaxed text-muted">&ldquo;{bot.blurb}&rdquo;</p>
                  {/* Strength as ten segments: easier to read than a number */}
                  <div className="mt-4 w-full">
                    <div className="mb-1.5 flex justify-between text-[12px]">
                      <span className="font-semibold text-muted">Strength</span>
                      <span className="font-mono text-faint">{strength} / 10</span>
                    </div>
                    <div className="grid grid-cols-10 gap-1" aria-hidden>
                      {Array.from({ length: 10 }, (_, k) => (
                        <motion.span
                          key={k}
                          initial={{ opacity: 0, scaleY: 0.4 }}
                          animate={{ opacity: 1, scaleY: 1 }}
                          transition={{ delay: k * 0.03, duration: 0.3 }}
                          className="h-2 rounded-full"
                          style={{ background: k < strength ? "var(--tone)" : "var(--surface-3)" }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center text-center">
                {/* A teal banner, like the bot's, with the two-player mark on it */}
                <div className="h-24 w-full border-b border-line [background:linear-gradient(135deg,color-mix(in_srgb,var(--tone)_35%,transparent),color-mix(in_srgb,var(--tone)_10%,transparent))]" />
                <div className="icon-chip -mt-10 !h-20 !w-20 !rounded-2xl bg-surface ring-4 ring-[var(--surface)]">
                  <PawnPairIcon size={44} />
                </div>
                <h2 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] leading-none">Pass &amp; play</h2>
                <p className="mt-3 max-w-[32ch] px-6 text-[14px] leading-relaxed text-muted">Add your names so the review knows who&apos;s who. Optional.</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="px-6 pb-6">
          {mode === "bot" && (
            <div className="mt-6">
              <p className="mb-2 text-[12px] font-medium text-faint">Your colour</p>
              <LayoutGroup id="side">
                <div className="grid grid-cols-3 rounded-2xl border border-line bg-surface-2 p-1" role="radiogroup" aria-label="Your colour">
                  {(
                    [
                      { id: "w", label: "White", icon: <span className="h-3.5 w-3.5 rounded-full border border-line-strong bg-[#f4f1ea]" /> },
                      { id: "random", label: "Random", icon: <Shuffle size={15} /> },
                      { id: "b", label: "Black", icon: <span className="h-3.5 w-3.5 rounded-full border border-line-strong bg-[#1d1f22]" /> },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.id}
                      role="radio"
                      aria-checked={side === o.id}
                      onClick={() => (play("click"), setSide(o.id))}
                      className={`relative flex h-11 items-center justify-center gap-2 rounded-xl text-[13px] font-semibold ${side === o.id ? "text-text" : "text-muted hover:text-text"}`}
                    >
                      {side === o.id && (
                        <motion.span
                          layoutId="side-pill"
                          className="absolute inset-0 rounded-md bg-surface-3"
                          transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
                        />
                      )}
                      <span className="relative grid place-items-center">{o.icon}</span>
                      <span className="relative">{o.label}</span>
                    </button>
                  ))}
                </div>
              </LayoutGroup>
            </div>
          )}

          {mode === "pass" && (
            <div className="mt-5 space-y-2">
              {(["w", "b"] as const).map((c) => (
                <label key={c} className="flex h-12 items-center gap-3 rounded-2xl border border-line bg-surface-2 px-3.5 focus-within:border-line-strong">
                  <span className={`h-4 w-4 shrink-0 rounded-full border border-line-strong ${c === "w" ? "bg-[#f4f1ea]" : "bg-[#1d1f22]"}`} />
                  <input
                    value={players[c]}
                    onChange={(e) => setPlayers({ ...players, [c]: e.target.value.slice(0, 24) })}
                    placeholder={c === "w" ? "White player's name" : "Black player's name"}
                    aria-label={c === "w" ? "White player's name" : "Black player's name"}
                    className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
                  />
                </label>
              ))}
            </div>
          )}

          <button onClick={onStart} className="btn btn-primary mt-6 h-13 w-full py-3.5 text-[16px]">
            {mode === "bot" ? `Play ${bot.name.split(" ").at(-1)}` : "Start the game"} <ArrowRight size={18} />
          </button>

          {mode === "bot" && (
            <div className="mt-4 rounded-2xl bg-surface-2 p-3.5">
              <p className="text-[12.5px] font-semibold text-muted">Your record vs {bot.name.split(" ").at(-1)}</p>
              {record.won + record.drawn + record.lost ? (
                <>
                  <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
                    {(
                      [
                        [record.won, "var(--l-best)"],
                        [record.drawn, "var(--faint)"],
                        [record.lost, "var(--l-blunder)"],
                      ] as const
                    ).map(([n, c], k) => (n ? <span key={k} style={{ flex: n, background: c }} /> : null))}
                  </div>
                  <p className="mt-2 text-[12.5px]">
                    <span className="font-semibold text-[var(--l-best)]">{record.won} won</span>
                    <span className="text-faint"> · {record.drawn} drawn · </span>
                    <span className="font-semibold text-[var(--l-blunder)]">{record.lost} lost</span>
                  </p>
                </>
              ) : (
                <p className="mt-1 text-[12.5px] text-faint">No games yet. Your first one is waiting.</p>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------- game */

function Game({
  mode,
  bot,
  user,
  players,
  onRematch,
  onExit,
}: {
  mode: Mode;
  bot: Bot;
  user: Color;
  players: Players;
  onRematch: () => void;
  onExit: () => void;
}) {
  const router = useRouter();
  const game = useChessGame();
  const [flip, setFlip] = useState(false);
  const [tilt, setTilt] = useState(false);
  const [resigned, setResigned] = useState<Color | null>(null);
  const engine = useRef<StockfishEngine | null>(null);
  const botColor: Color = user === "w" ? "b" : "w";
  const vsBot = mode === "bot";

  const result = useMemo<Result | null>(() => {
    const c = game.chess;
    if (resigned) return { winner: resigned === "w" ? "b" : "w", reason: "by resignation" };
    if (c.isCheckmate()) return { winner: c.turn() === "w" ? "b" : "w", reason: "by checkmate" };
    if (c.isStalemate()) return { winner: null, reason: "by stalemate" };
    if (c.isThreefoldRepetition()) return { winner: null, reason: "by repetition" };
    if (c.isInsufficientMaterial()) return { winner: null, reason: "by insufficient material" };
    if (c.isDraw()) return { winner: null, reason: "by the 50-move rule" };
    return null;
  }, [game.chess, resigned]);

  const botTurn = vsBot && !result && game.turn === botColor;

  // The bot thinks, then moves after a short, human-feeling pause
  useEffect(() => {
    if (!botTurn) return;
    let cancelled = false;
    const t0 = Date.now();
    (async () => {
      engine.current ??= new StockfishEngine(bot.lines);
      engine.current.setLines(bot.lines);
      try {
        const res = await engine.current.analyse(game.fen, bot.depth);
        const legal = game.chess.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
        const uci = chooseMove(res.lines, botColor, legal, bot);
        // Opening moves come quickly; after that the bot takes a real think, like a person would
        const think = game.chess.history().length < 10 ? 500 + Math.random() * 700 : 1100 + Math.random() * 1900;
        await new Promise((r) => setTimeout(r, Math.max(0, think - (Date.now() - t0))));
        if (!cancelled) game.apply(uci);
      } catch {
        // cancelled by a takeback, resign or leaving the page
      }
    })();
    return () => {
      cancelled = true;
      engine.current?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the position changes
  }, [botTurn, game.fen]);

  useEffect(() => () => engine.current?.stop(), []);

  // Browsing earlier moves: `view` is the ply on the board (null = the live position)
  const plies = game.history.length;
  const [view, setView] = useState<number | null>(null);
  const [seenPlies, setSeenPlies] = useState(plies);
  if (seenPlies !== plies) {
    // a move was made or taken back: jump back to the live position
    setSeenPlies(plies);
    setView(null);
  }
  const shown = view ?? plies;
  const live = shown === plies;
  const goTo = (ply: number) => setView(Math.max(0, Math.min(plies, ply)) === plies ? null : Math.max(0, ply));
  const shownMove = shown > 0 ? game.history[shown - 1] : null;
  const shownPieces = game.frames[shown] ?? game.pieces;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const to = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: plies }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      goTo(to);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const material = useMemo(() => materialOf(shownPieces), [shownPieces]);

  const flipped = (vsBot ? user === "b" : false) !== flip;
  const canInput = !result && !botTurn && live;
  const prefs = useBoardPrefs();
  // Pre-move: while the bot thinks, queue your next move; it's played the moment the bot has moved
  const [premove, setPremove] = useState<{ from: string; to: string } | null>(null);
  const premoveInput =
    vsBot && botTurn && live && prefs.premoves
      ? {
          canMove: (sq: string) => game.chess.get(sq as never)?.color === user,
          targets: (sq: string) => premoveTargets(game.fen, sq, user),
          onMove: (from: string, to: string) => (play("click"), setPremove({ from, to })),
        }
      : null;
  const input = canInput ? game.inputFor(vsBot ? [user] : ["w", "b"]) : premoveInput;
  useEffect(() => {
    if (!premove || botTurn || result || game.turn !== user) return;
    const { from, to } = premove;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a pre-move is used once, right after the bot's move lands
    setPremove(null);
    const pawn = game.chess.get(from as never)?.type === "p";
    // Not legal any more (the bot's move changed things): the pre-move is simply dropped
    game.apply(from + to + (pawn && (to[1] === "8" || to[1] === "1") ? "q" : ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run when the bot's move lands
  }, [game.fen, botTurn]);

  const names = (vsBot ? { [user]: myName(), [botColor]: bot.name } : { w: players.w.trim() || "White", b: players.b.trim() || "Black" }) as Record<Color, string>;

  const takeback = () => {
    play("click");
    setPremove(null);
    if (!vsBot) return game.undo(1);
    // Undo the bot's reply too, so it's your move again
    game.undo(game.turn === user ? 2 : 1);
  };

  const resultTag = !result ? "*" : result.winner === null ? "1/2-1/2" : result.winner === "w" ? "1-0" : "0-1";

  const pgnText = () => {
    const headers: Record<string, string> = {
      Event: vsBot ? `Kibitz vs ${bot.name}` : "Kibitz pass & play",
      Site: "Kibitz",
      Date: new Date().toISOString().slice(0, 10).replaceAll("-", "."),
      White: names.w,
      Black: names.b,
      Result: resultTag,
    };
    if (vsBot) headers[botColor === "w" ? "WhiteElo" : "BlackElo"] = String(bot.rating);
    return game.pgn(headers);
  };

  const review = () => {
    queueReview(pgnText(), vsBot ? user : null);
    router.push("/review");
  };

  // Record the result once
  const recorded = useRef(false);
  useEffect(() => {
    if (!result || recorded.current) return;
    recorded.current = true;
    if (!vsBot) return;
    const key = result.winner === null ? "drawn" : result.winner === user ? "won" : "lost";
    recordBotGame(
      {
        id: `kibitz-${Date.now()}`,
        source: "kibitz",
        botId: bot.id,
        side: user,
        white: { name: names.w, rating: botColor === "w" ? bot.rating : undefined },
        black: { name: names.b, rating: botColor === "b" ? bot.rating : undefined },
        result: resultTag,
        playedAt: Date.now(),
        pgn: pgnText(),
      },
      key,
    );
    setTimeout(() => play(key === "won" ? "sparkle" : "end"), 350);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- record once, when the game ends
  }, [result]);

  const top: Color = flipped ? "w" : "b";
  const bottom: Color = flipped ? "b" : "w";
  const strip = (c: Color) => (
    <div className="flex h-11 items-center gap-2.5 pl-1">
      {vsBot && c === botColor ? (
        <BotAvatar bot={bot} size={34} />
      ) : (
        <span className={`grid h-[34px] w-[34px] place-items-center rounded-[11px] text-[13px] font-bold ${c === "w" ? "bg-[#ece8df] text-[#22262c]" : "bg-[#2a2e33] text-[#eef0f2] ring-1 ring-line-strong"}`}>
          {names[c][0]?.toUpperCase()}
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-[14px] font-semibold leading-tight">
          {names[c]}
          {vsBot && c === botColor && <span className="ml-1.5 font-mono text-[12px] font-normal text-muted">({bot.rating})</span>}
        </p>
        <Captured pieces={material.captured[c]} color={c === "w" ? "b" : "w"} lead={material.lead[c]} fallback={c === "w" ? "White" : "Black"} />
      </div>
      <AnimatePresence>
        {((vsBot && c === botColor && botTurn) || (!result && !vsBot && game.turn === c)) && (
          <motion.span
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[12px] font-medium text-muted"
          >
            {vsBot ? (
              <>
                Thinking
                <span className="flex gap-0.5">
                  {[0, 1, 2].map((i) => (
                    <motion.span key={i} className="h-1 w-1 rounded-full bg-text" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
                  ))}
                </span>
              </>
            ) : (
              "To move"
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );

  const pairs: [string, string | undefined][] = [];
  for (let i = 0; i < game.history.length; i += 2) pairs.push([game.history[i].san, game.history[i + 1]?.san]);
  const listEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scroll only the move box, never the page (scrollIntoView jumps the whole page on phones)
    const box = listEnd.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [game.history.length]);

  const headline = !result
    ? null
    : result.winner === null
      ? "Draw"
      : vsBot
        ? result.winner === user
          ? "You won!"
          : `${bot.name} won`
        : `${result.winner === "w" ? "White" : "Black"} wins`;

  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_330px] md:gap-6">
      {/* Back to the bot list; a game in progress asks first, since it isn't saved */}
      <button
        onClick={() => {
          if (!result && game.history.length > 0 && !window.confirm("Leave this game? It won't be saved.")) return;
          play("click");
          onExit();
        }}
        className="-ml-2 inline-flex h-9 w-fit items-center gap-1.5 rounded-lg px-2.5 text-[13.5px] font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-text md:col-span-2"
      >
        <ArrowLeft size={15} /> {vsBot ? "Back to bots" : "Back to Play"}
      </button>
      <section className="relative mx-auto w-full md:max-w-[max(360px,calc(100dvh-14rem))]">
        {strip(top)}
        <div className="board-3d-stage my-1.5">
          <div
            className={`board-flat rounded-[10px] p-[4px]`}
            style={{ background: "var(--board-frame)" }}
          >
            <Board
              view3d={tilt}
              pieces={shownPieces}
              flipped={flipped}
              lastMove={shownMove ? { from: shownMove.from, to: shownMove.to } : null}
              check={live ? game.check : checkedKing(shownMove?.after ?? START_FEN)}
              input={input}
              marks={premove ? [premove.from, premove.to].map((square) => ({ square, color: "rgb(235 97 80 / 0.55)" })) : undefined}
              onRightClick={() => setPremove(null)}
              promotion={live && game.promo ? { square: game.promo.to, color: game.turn, onPick: (p) => game.promote(p), onCancel: game.cancelPromo } : null}
            />
          </div>
        </div>
        {strip(bottom)}

        <AnimatePresence>
          {result && (
            <motion.div
              className="absolute inset-0 z-30 grid place-items-center rounded-[18px] bg-[rgb(6_8_7/0.55)] p-4 backdrop-blur-[3px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
            >
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", duration: 0.5, bounce: 0.2, delay: 0.55 }}
                className="glass w-full max-w-[340px] rounded-xl p-6 text-center"
                role="dialog"
                aria-labelledby="result-title"
              >
                {vsBot && <BotAvatar bot={bot} size={64} className="mx-auto" />}
                <h2 id="result-title" className="mt-4 text-[22px] font-semibold tracking-[-0.02em] leading-none">
                  {headline}
                </h2>
                <p className="mt-2 text-[14px] text-muted">
                  {resultTag.replace("1/2-1/2", "½–½")} {result.reason}
                </p>
                <button onClick={review} className="btn btn-primary mt-6 h-12 w-full text-[15px]">
                  Review this game <ArrowRight size={17} />
                </button>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button onClick={onRematch} className="btn btn-ghost h-11 text-[14px]">
                    Rematch
                  </button>
                  <button onClick={onExit} className="btn btn-ghost h-11 text-[14px]">
                    {vsBot ? "New bot" : "Back"}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <aside className="md:relative md:self-stretch">
        <div className="flex flex-col gap-3 panel p-4 md:absolute md:inset-0">
          <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
            {vsBot ? <BotAvatar bot={bot} size={44} /> : <PawnPairIcon size={44} className="shrink-0" />}
            <div className="min-w-0">
              <p className="truncate font-semibold">{vsBot ? bot.name : `${names.w} vs ${names.b}`}</p>
              <p className="truncate text-[12.5px] text-muted">
                {result
                  ? `${headline} ${result.reason}`
                  : !vsBot && players[game.turn].trim()
                    ? `${names[game.turn]} (${game.turn === "w" ? "White" : "Black"}) to move`
                    : game.turn === "w"
                      ? "White to move"
                      : "Black to move"}
              </p>
            </div>
          </div>

          <div className="quiet-scroll min-h-[120px] flex-1 overflow-y-auto rounded-2xl bg-surface-2/60 p-2 font-mono text-[13.5px]">
            {pairs.length === 0 && <p className="p-3 font-sans text-[13px] text-faint">Moves will appear here.</p>}
            {pairs.map(([w, b], i) => (
              <div key={i} className="grid grid-cols-[2.25rem_1fr_1fr] items-center rounded-lg px-1.5 py-1 odd:bg-surface-2">
                <span className="text-faint">{i + 1}.</span>
                <MoveButton san={w} active={shown === i * 2 + 1} onClick={() => goTo(i * 2 + 1)} />
                {b && <MoveButton san={b} active={shown === i * 2 + 2} onClick={() => goTo(i * 2 + 2)} />}
              </div>
            ))}
            <div ref={listEnd} />
          </div>

          <div className="grid grid-cols-4 gap-1.5" aria-label="Browse moves">
            {(
              [
                ["First move", 0, CaretDoubleLeft],
                ["Previous move", shown - 1, CaretLeft],
                ["Next move", shown + 1, CaretRight],
                ["Latest move", plies, CaretDoubleRight],
              ] as const
            ).map(([label, to, Icon]) => (
              <button
                key={label}
                onClick={() => goTo(to)}
                disabled={to < 0 || to > plies || to === shown}
                aria-label={label}
                title={label}
                className="pressable grid h-10 place-items-center rounded-xl bg-surface-2 text-muted hover:bg-surface-3 hover:text-text disabled:pointer-events-none disabled:opacity-35"
              >
                <Icon size={17} />
              </button>
            ))}
          </div>
          {!live && (
            <button onClick={() => goTo(plies)} className="-mt-1 text-[12.5px] font-medium text-muted hover:text-text hover:underline">
              Viewing move {Math.ceil(shown / 2) || 0}. Back to the game
            </button>
          )}

          <div className="grid grid-cols-4 gap-1.5">
            <Tool label="Take back" onClick={takeback} disabled={!!result || game.history.length < (vsBot && user === "b" ? 2 : 1)}>
              <ArrowCounterClockwise size={18} />
            </Tool>
            <Tool label="Flip" onClick={() => setFlip((v) => !v)}>
              <ArrowsDownUp size={18} />
            </Tool>
            <Tool label="3D" onClick={() => setTilt((v) => !v)} active={tilt}>
              <Cube size={18} strokeWidth={tilt ? 2.5 : 2} />
            </Tool>
            <Tool
              label={result ? "New" : "Resign"}
              onClick={() => {
                if (result) return onExit();
                play("end");
                setResigned(vsBot ? user : game.turn);
              }}
              danger={!result}
            >
              <Flag size={18} />
            </Tool>
          </div>
          {result && (
            <button onClick={review} className="btn btn-primary h-11 w-full text-[14px]">
              Review this game <ArrowRight size={16} />
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

/** The little row of captured pieces under a player's name, plus "+3" when they're ahead. */
function Captured({ pieces, color, lead, fallback }: { pieces: PieceType[]; color: Color; lead: number; fallback: string }) {
  if (pieces.length === 0 && lead === 0) return <p className="text-[12px] leading-tight text-faint">{fallback}</p>;
  return (
    <p className="flex h-4 items-center text-[12px] leading-tight text-muted" aria-label={`Captured: ${pieces.join(" ") || "none"}${lead ? `, ahead by ${lead}` : ""}`}>
      {pieces.map((t, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- tiny static SVGs, same as the board
        <img key={i} src={`/pieces/cburnett/${color}${t.toUpperCase()}.svg`} alt="" className={`h-4 w-4 ${i > 0 && pieces[i - 1] === t ? "-ml-2" : ""}`} />
      ))}
      {lead > 0 && <span className="ml-1 font-mono font-semibold">+{lead}</span>}
    </p>
  );
}

function MoveButton({ san, active, onClick }: { san: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`justify-self-start rounded-md px-1.5 py-0.5 text-left hover:bg-surface-3 ${active ? "bg-primary-soft font-semibold text-gold" : ""}`}>
      {san}
    </button>
  );
}

function Tool({
  label,
  onClick,
  disabled,
  active,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`pressable flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold disabled:pointer-events-none disabled:opacity-35 ${
        active
          ? "bg-primary-soft text-gold"
          : danger
            ? "bg-surface-2 text-muted hover:bg-[rgb(232_92_74/0.12)] hover:text-[var(--l-blunder)]"
            : "bg-surface-2 text-muted hover:bg-surface-3 hover:text-text"
      }`}
    >
      {children}
      {label}
    </button>
  );
}

/** Where a piece could go if it were your move now: used to offer pre-move squares while the bot thinks. */
function premoveTargets(fen: string, square: string, side: Color): string[] {
  const f = fen.split(" ");
  f[1] = side;
  f[3] = "-";
  try {
    return new Chess(f.join(" "), { skipValidation: true }).moves({ square: square as never, verbose: true }).map((m) => m.to);
  } catch {
    return [];
  }
}
