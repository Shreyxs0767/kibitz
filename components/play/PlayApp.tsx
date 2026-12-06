"use client";

import {
  ArrowCounterClockwise,
  ArrowRight,
  ArrowsDownUp,
  Crown,
  Cube,
  Flag,
  Robot,
  Shuffle,
  UsersThree,
} from "@phosphor-icons/react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Board } from "@/components/board/Board";
import { useChessGame } from "@/hooks/useChessGame";
import type { Color } from "@/lib/analysis/types";
import { StockfishEngine } from "@/lib/engine/engine";
import { BOTS, chooseMove, LEVELS, type Bot } from "@/lib/engine/bots";
import { BotAvatar } from "./BotAvatar";

export { BotAvatar };
import { queueReview } from "@/lib/handoff";
import { NO_SCORE, profileStore, recordBotGame, useStats } from "@/lib/profile";
import { play } from "@/lib/sound";

type Mode = "bot" | "pass";
type Side = Color | "random";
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
  const [match, setMatch] = useState<{ mode: Mode; bot: Bot; user: Color; id: number } | null>(null);

  const start = () => {
    const user: Color = side === "random" ? (Math.random() < 0.5 ? "w" : "b") : side;
    play("start");
    setMatch({ mode, bot, user, id: Date.now() });
  };

  if (match) return <Game key={match.id} {...match} onRematch={start} onExit={() => setMatch(null)} />;
  return <Setup mode={mode} setMode={setMode} bot={bot} setBot={setBot} side={side} setSide={setSide} onStart={start} />;
}

/* ------------------------------------------------------------------ setup */

function Setup({
  mode,
  setMode,
  bot,
  setBot,
  side,
  setSide,
  onStart,
}: {
  mode: Mode;
  setMode: (m: Mode) => void;
  bot: Bot;
  setBot: (b: Bot) => void;
  side: Side;
  setSide: (s: Side) => void;
  onStart: () => void;
}) {
  const stats = useStats();
  return (
    <div className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div className="min-w-0">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f1cd76]">Play</p>
        <h1 className="mt-2 font-serif text-[40px] font-medium leading-[1.05] tracking-tight md:text-[48px]">Pick your opponent.</h1>
        <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-muted">
          Seventeen bots, from someone who just learned the rules to full engine strength, or pass the device to a friend. Every game opens in a free review.
        </p>

        <LayoutGroup>
          <div className="mt-6 inline-flex rounded-2xl border border-line bg-surface-2 p-1" role="tablist">
            {(
              [
                { id: "bot", label: "Computer", icon: <Robot size={17} weight="duotone" /> },
                { id: "pass", label: "Pass & play", icon: <UsersThree size={17} weight="duotone" /> },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={mode === m.id}
                onClick={() => (play("click"), setMode(m.id))}
                className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-semibold ${mode === m.id ? "text-text" : "text-muted hover:text-text"}`}
              >
                {mode === m.id && (
                  <motion.span layoutId="play-mode" className="absolute inset-0 rounded-xl bg-surface-3 shadow-[inset_0_1px_0_var(--highlight)]" transition={{ type: "spring", duration: 0.35, bounce: 0.15 }} />
                )}
                <span className="relative">{m.icon}</span>
                <span className="relative">{m.label}</span>
              </button>
            ))}
          </div>
        </LayoutGroup>

        {mode === "bot" ? (
          <div className="mt-6 space-y-6">
            {LEVELS.map((level, li) => {
              const min = li ? LEVELS[li - 1].max : 0;
              const group = BOTS.filter((b) => b.rating > min && b.rating <= level.max);
              return (
                <section key={level.name}>
                  <h2 className="mb-2.5 flex items-baseline gap-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-faint">
                    {level.name}
                    <span className="font-mono normal-case tracking-normal">
                      {group[0].rating}–{group.at(-1)!.rating}
                    </span>
                  </h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                    {group.map((b, i) => {
                      const on = b.id === bot.id;
                      return (
                        <motion.button
                          key={b.id}
                          onClick={() => (play("click"), setBot(b))}
                          aria-pressed={on}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: li * 0.06 + i * 0.03, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                          whileHover={{ y: -3 }}
                          whileTap={{ scale: 0.97 }}
                          className={`group relative flex flex-col items-center rounded-[22px] border p-3.5 text-center transition-colors ${
                            on ? "border-[rgb(220_170_72/0.55)] bg-[rgb(220_170_72/0.08)]" : "border-line bg-surface hover:border-line-strong"
                          }`}
                        >
                          {on && (
                            <motion.span
                              layoutId="bot-glow"
                              className="pointer-events-none absolute inset-0 rounded-[22px] shadow-[0_0_0_1px_rgb(241_205_118/0.5),0_18px_40px_-18px_rgb(220_170_72/0.6)]"
                              transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                            />
                          )}
                          <BotAvatar bot={b} size={64} className="transition-transform duration-300 group-hover:scale-105" />
                          <p className="mt-2.5 w-full truncate text-[14px] font-semibold">{b.name}</p>
                          <p className="mt-1 rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[12px] tabular-nums text-muted">{b.rating}</p>
                          {stats.bots[b.id] && (
                            <p className="mt-1.5 font-mono text-[11px] tabular-nums text-faint" aria-label={`Your score: ${stats.bots[b.id].won} won, ${stats.bots[b.id].drawn} drawn, ${stats.bots[b.id].lost} lost`}>
                              {stats.bots[b.id].won}W {stats.bots[b.id].drawn}D {stats.bots[b.id].lost}L
                            </p>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="glass mt-6 rounded-[26px] p-6">
            <UsersThree size={30} weight="duotone" className="text-[#f1cd76]" />
            <h2 className="mt-3 font-serif text-[26px] font-medium">Two players, one board.</h2>
            <p className="mt-1.5 max-w-[48ch] text-[14.5px] leading-relaxed text-muted">
              Play a friend on this device. When you&apos;re done, review the game together and see who really played better.
            </p>
          </div>
        )}
      </div>

      {/* Selected opponent */}
      <aside className="glass sticky top-6 rounded-[28px] p-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode === "bot" ? bot.id : "pass"}
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            className="flex flex-col items-center text-center"
          >
            {mode === "bot" ? (
              <>
                <div className="drift">
                  <BotAvatar bot={bot} size={112} />
                </div>
                <h2 className="mt-4 font-serif text-[30px] font-medium leading-none">{bot.name}</h2>
                <p className="mt-2 font-mono text-[13px] text-[#f1cd76]">Rating {bot.rating}</p>
                <p className="mt-3 max-w-[32ch] text-[14px] leading-relaxed text-muted">{bot.blurb}</p>
              </>
            ) : (
              <>
                <div className="drift grid h-24 w-24 place-items-center rounded-[30px] bg-gradient-to-br from-[#f1cd76] to-[#3f9459] text-white shadow-xl">
                  <UsersThree size={44} weight="duotone" />
                </div>
                <h2 className="mt-4 font-serif text-[30px] font-medium leading-none">Pass &amp; play</h2>
                <p className="mt-3 max-w-[32ch] text-[14px] leading-relaxed text-muted">White moves first. Hand over the device after each move.</p>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        {mode === "bot" && (
          <fieldset className="mt-6">
            <legend className="mb-2 text-[13px] font-semibold text-muted">I play as</legend>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "w", label: "White", icon: <Crown size={20} weight="fill" className="text-[#f4f1ea]" /> },
                  { id: "random", label: "Random", icon: <Shuffle size={20} weight="bold" /> },
                  { id: "b", label: "Black", icon: <Crown size={20} weight="fill" className="text-[#1d1f22] drop-shadow-[0_0_1px_rgb(255_255_255/0.6)]" /> },
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  onClick={() => (play("click"), setSide(o.id))}
                  aria-pressed={side === o.id}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border py-3 text-[13px] font-semibold transition-colors ${
                    side === o.id ? "border-[rgb(220_170_72/0.55)] bg-[rgb(220_170_72/0.1)] text-text" : "border-line bg-surface-2 text-muted hover:text-text"
                  }`}
                >
                  {o.icon}
                  {o.label}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <button onClick={onStart} className="btn btn-gold mt-6 h-13 w-full py-3.5 text-[16px]">
          Play {mode === "bot" ? bot.name.split(" ").at(-1) : "now"} <ArrowRight size={18} weight="bold" />
        </button>

        {mode === "bot" && (
          <div className="mt-5 border-t border-line pt-4">
          <p className="mb-2 text-center text-[12px] font-semibold text-muted">Your score vs {bot.name}</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Won", (stats.bots[bot.id] ?? NO_SCORE).won, "var(--l-best)"],
              ["Drawn", (stats.bots[bot.id] ?? NO_SCORE).drawn, "var(--muted)"],
              ["Lost", (stats.bots[bot.id] ?? NO_SCORE).lost, "var(--l-blunder)"],
            ].map(([label, n, c]) => (
              <div key={label as string}>
                <p className="font-mono text-[20px] font-semibold tabular-nums" style={{ color: c as string }}>
                  {n}
                </p>
                <p className="text-[11px] uppercase tracking-[0.08em] text-faint">{label}</p>
              </div>
            ))}
          </div>
          </div>
        )}
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------- game */

function Game({
  mode,
  bot,
  user,
  onRematch,
  onExit,
}: {
  mode: Mode;
  bot: Bot;
  user: Color;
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
        await new Promise((r) => setTimeout(r, Math.max(0, 450 + Math.random() * 500 - (Date.now() - t0))));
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

  const flipped = (vsBot ? user === "b" : false) !== flip;
  const canInput = !result && !botTurn;
  const input = canInput ? game.inputFor(vsBot ? [user] : ["w", "b"]) : null;

  const names = (vsBot ? { [user]: myName(), [botColor]: bot.name } : { w: "White", b: "Black" }) as Record<Color, string>;

  const takeback = () => {
    play("click");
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
        <p className="text-[12px] leading-tight text-faint">{c === "w" ? "White" : "Black"}</p>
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
                    <motion.span key={i} className="h-1 w-1 rounded-full bg-[#f1cd76]" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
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
    // braces matter: newer browsers return a Promise from scrollIntoView
    listEnd.current?.scrollIntoView({ block: "nearest" });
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
      <section className="relative mx-auto w-full md:max-w-[max(360px,calc(100dvh-11rem))]">
        {strip(top)}
        <div className="board-3d-stage my-1.5">
          <div
            className={`${tilt ? "board-3d" : "board-flat"} rounded-[14px] p-[5px] shadow-[0_1px_0_var(--highlight)_inset,0_30px_60px_-24px_rgb(0_0_0/0.75)]`}
            style={{ background: "var(--board-frame)" }}
          >
            <Board
              pieces={game.pieces}
              flipped={flipped}
              lastMove={game.lastMove}
              check={game.check}
              input={input}
              promotion={game.promo ? { square: game.promo.to, color: game.turn, onPick: (p) => game.promote(p), onCancel: game.cancelPromo } : null}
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
                className="glass w-full max-w-[340px] rounded-[28px] p-6 text-center"
                role="dialog"
                aria-labelledby="result-title"
              >
                {vsBot && <BotAvatar bot={bot} size={64} className="mx-auto" />}
                <h2 id="result-title" className="mt-4 font-serif text-[34px] font-medium leading-none">
                  {headline}
                </h2>
                <p className="mt-2 text-[14px] text-muted">
                  {resultTag.replace("1/2-1/2", "½–½")} {result.reason}
                </p>
                <button onClick={review} className="btn btn-gold mt-6 h-12 w-full text-[15px]">
                  Review this game <ArrowRight size={17} weight="bold" />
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
        <div className="flex flex-col gap-3 rounded-[26px] border border-line bg-surface p-4 shadow-[var(--shadow)] md:absolute md:inset-0">
          <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
            {vsBot ? <BotAvatar bot={bot} size={44} /> : <UsersThree size={36} weight="duotone" className="text-[#f1cd76]" />}
            <div className="min-w-0">
              <p className="truncate font-semibold">{vsBot ? bot.name : "Pass & play"}</p>
              <p className="truncate text-[12.5px] text-muted">
                {result ? `${headline} ${result.reason}` : game.turn === "w" ? "White to move" : "Black to move"}
              </p>
            </div>
          </div>

          <div className="quiet-scroll min-h-[120px] flex-1 overflow-y-auto rounded-2xl bg-surface-2/60 p-2 font-mono text-[13.5px]">
            {pairs.length === 0 && <p className="p-3 font-sans text-[13px] text-faint">Moves will appear here.</p>}
            {pairs.map(([w, b], i) => (
              <div key={i} className="grid grid-cols-[2.25rem_1fr_1fr] items-center rounded-lg px-1.5 py-1 odd:bg-surface-2">
                <span className="text-faint">{i + 1}.</span>
                <span className={i * 2 === game.history.length - 1 ? "font-semibold text-[#f1cd76]" : ""}>{w}</span>
                <span className={i * 2 + 1 === game.history.length - 1 ? "font-semibold text-[#f1cd76]" : ""}>{b ?? ""}</span>
              </div>
            ))}
            <div ref={listEnd} />
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <Tool label="Take back" onClick={takeback} disabled={!!result || game.history.length < (vsBot && user === "b" ? 2 : 1)}>
              <ArrowCounterClockwise size={18} weight="bold" />
            </Tool>
            <Tool label="Flip" onClick={() => setFlip((v) => !v)}>
              <ArrowsDownUp size={18} weight="bold" />
            </Tool>
            <Tool label="3D" onClick={() => setTilt((v) => !v)} active={tilt}>
              <Cube size={18} weight={tilt ? "fill" : "bold"} />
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
              <Flag size={18} weight="bold" />
            </Tool>
          </div>
          {result && (
            <button onClick={review} className="btn btn-gold h-11 w-full text-[14px]">
              Review this game <ArrowRight size={16} weight="bold" />
            </button>
          )}
        </div>
      </aside>
    </div>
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
          ? "bg-[rgb(220_170_72/0.16)] text-[#f1cd76]"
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
