"use client";

import { ArrowCounterClockwise, ArrowLeft, ArrowsDownUp, BookOpen, Cube, Trophy } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Board } from "@/components/board/Board";
import { START_FEN, useChessGame } from "@/hooks/useChessGame";
import { queueReview } from "@/lib/handoff";
import { fetchMasterPgn, fetchMasters, START_LINES, total, type ExplorerResult } from "@/lib/learn/explorer";
import { play } from "@/lib/sound";

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
const compact = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n.toLocaleString());

/** Masters opening explorer: play moves on the board, see what strong players chose and how it went. */
export function OpeningsExplorer() {
  const router = useRouter();
  const game = useChessGame();
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState(true);
  const key = game.ucis.join(",");
  const [data, setData] = useState<{ key: string; result: ExplorerResult } | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const [name, setName] = useState<{ eco: string; name: string } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchMasters(game.ucis, ac.signal).then(
      (result) => {
        setData({ key, result });
        if (result.opening || game.ucis.length === 0) setName(result.opening);
      },
      (e: Error) => !ac.signal.aborted && setError({ key, message: e.message }),
    );
    return () => ac.abort();
  }, [key, game.ucis]);

  const result = data?.key === key ? data.result : null;
  const failed = error?.key === key ? error.message : null;
  const games = result ? total(result) : 0;

  // The explorer writes castling as king-takes-rook (e1h1), so match its moves by SAN.
  const playSan = (san: string) => {
    const m = game.chess.moves({ verbose: true }).find((x) => x.san === san);
    if (m) game.apply(m.from + m.to + (m.promotion ?? ""));
  };

  const openGame = async (id: string) => {
    setOpening(id);
    try {
      queueReview(await fetchMasterPgn(id), null);
      router.push("/review");
    } catch {
      setOpening(null);
    }
  };

  const pairs: string[] = game.history.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m.san}` : m.san));

  return (
    <div className="w-full space-y-5 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f1cd76]">Openings explorer</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.h1
              key={name?.name ?? "start"}
              initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
              transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
              className="mt-1.5 font-serif text-[32px] font-medium leading-tight tracking-tight md:text-[40px]"
            >
              {name ? (
                <>
                  {name.name} <span className="align-middle font-mono text-[15px] text-faint">{name.eco}</span>
                </>
              ) : (
                "Starting position"
              )}
            </motion.h1>
          </AnimatePresence>
        </div>
        <div className="quiet-scroll -mx-1 flex w-full min-w-0 gap-1.5 overflow-x-auto px-1 pb-1 lg:w-auto">
          {START_LINES.map((l) => (
            <button
              key={l.name}
              onClick={() => (play("click"), game.reset(START_FEN, l.ucis))}
              className="pressable shrink-0 rounded-full border border-line bg-surface px-3.5 py-2 text-[13px] font-medium text-muted hover:border-line-strong hover:text-text"
            >
              {l.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 md:grid-cols-[minmax(0,1fr)_400px]">
        <section className="mx-auto w-full md:max-w-[max(360px,calc(100dvh-14rem))]">
          <div className="board-3d-stage">
            <div
              className={`${tilt ? "board-3d" : "board-flat"} rounded-[14px] p-[5px] shadow-[0_1px_0_var(--highlight)_inset,0_30px_60px_-24px_rgb(0_0_0/0.75)]`}
              style={{ background: "var(--board-frame)" }}
            >
              <Board
                pieces={game.pieces}
                flipped={flipped}
                lastMove={game.lastMove}
                check={game.check}
                input={game.inputFor(["w", "b"])}
                promotion={game.promo ? { square: game.promo.to, color: game.turn, onPick: (p) => game.promote(p), onCancel: game.cancelPromo } : null}
              />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate font-mono text-[13px] text-muted" title={pairs.join(" ")}>
              {pairs.length ? pairs.join(" ") : "Make a move, or pick an opening above."}
            </p>
            <Icon label="Back one move" onClick={() => game.undo()} disabled={!game.ucis.length}>
              <ArrowLeft size={17} weight="bold" />
            </Icon>
            <Icon label="Start again" onClick={() => game.reset()} disabled={!game.ucis.length}>
              <ArrowCounterClockwise size={17} weight="bold" />
            </Icon>
            <Icon label="Flip board" onClick={() => setFlipped((v) => !v)}>
              <ArrowsDownUp size={17} weight="bold" />
            </Icon>
            <Icon label="3D board" onClick={() => setTilt((v) => !v)} active={tilt}>
              <Cube size={17} weight={tilt ? "fill" : "bold"} />
            </Icon>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-[26px] border border-line bg-surface p-4 shadow-[var(--shadow)]">
            <div className="flex items-baseline justify-between px-1">
              <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
                <BookOpen size={17} weight="duotone" className="text-[#f1cd76]" /> Master moves
              </h2>
              <span className="text-[12.5px] text-faint">{result ? `${games.toLocaleString()} games` : " "}</span>
            </div>
            {result && games > 0 && <Wdl {...result} className="mt-3 h-2.5" />}

            <div className="mt-3 grid grid-cols-[3.5rem_3.5rem_3rem_minmax(0,1fr)] gap-x-2 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
              <span>Move</span>
              <span className="text-right">Games</span>
              <span className="text-right">Avg</span>
              <span className="text-right">Results</span>
            </div>
            <div className="mt-1 space-y-0.5">
              {failed ? (
                <p className="rounded-xl bg-surface-2 p-3 text-[13.5px] text-muted">{failed}</p>
              ) : !result ? (
                Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-9 rounded-xl" />)
              ) : result.moves.length === 0 ? (
                <p className="rounded-xl bg-surface-2 p-3 text-[13.5px] text-muted">No master games reach this position. You&apos;re on your own here.</p>
              ) : (
                result.moves.map((m, i) => (
                  <motion.button
                    key={m.uci}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.025, duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                    onClick={() => playSan(m.san)}
                    className="pressable grid h-9 w-full grid-cols-[3.5rem_3.5rem_3rem_minmax(0,1fr)] items-center gap-x-2 rounded-xl px-2 text-left text-[13.5px] hover:bg-surface-2"
                  >
                    <span className="font-mono font-semibold">{m.san}</span>
                    <span className="text-right font-mono text-muted">{compact(total(m))}</span>
                    <span className="text-right font-mono text-faint">{m.averageRating || "–"}</span>
                    <Wdl {...m} className="h-5" labels />
                  </motion.button>
                ))
              )}
            </div>
          </div>

          {result && result.topGames.length > 0 && (
            <div className="rounded-[26px] border border-line bg-surface p-4 shadow-[var(--shadow)]">
              <h2 className="flex items-center gap-1.5 px-1 text-[15px] font-semibold">
                <Trophy size={17} weight="duotone" className="text-[#f1cd76]" /> Top games
              </h2>
              <p className="px-1 text-[12.5px] text-faint">Tap one to review it move by move.</p>
              <div className="mt-2 space-y-0.5">
                {result.topGames.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => openGame(g.id)}
                    disabled={!!opening}
                    className="pressable flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2 disabled:opacity-60"
                  >
                    <span
                      className={`grid h-7 w-11 shrink-0 place-items-center rounded-lg font-mono text-[11.5px] font-semibold ${
                        g.winner === "white" ? "bg-[#ece6d8] text-[#1a1a1a]" : g.winner === "black" ? "bg-[#1b1d1c] text-[#ece6d8] ring-1 ring-line" : "bg-surface-3 text-muted"
                      }`}
                    >
                      {g.winner === "white" ? "1-0" : g.winner === "black" ? "0-1" : "½"}
                    </span>
                    <span className="min-w-0 flex-1 text-[13.5px] leading-tight">
                      <span className="block truncate">
                        {g.white.name} <span className="text-faint">{g.white.rating}</span>
                      </span>
                      <span className="block truncate">
                        {g.black.name} <span className="text-faint">{g.black.rating}</span>
                      </span>
                    </span>
                    <span className="font-mono text-[12.5px] text-faint">{opening === g.id ? "…" : g.year}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="px-2 text-[12px] text-faint">Over-the-board games by players rated 2200+, from the free Lichess masters database.</p>
        </aside>
      </div>
    </div>
  );
}

/** White / draw / black split as one bar. */
function Wdl({ white, draws, black, className = "", labels }: { white: number; draws: number; black: number; className?: string; labels?: boolean }) {
  const all = white + draws + black;
  const parts = [
    { n: white, bg: "bg-[#ece6d8]", fg: "text-[#1a1a1a]" },
    { n: draws, bg: "bg-[#7d817c]", fg: "text-white" },
    { n: black, bg: "bg-[#1b1d1c]", fg: "text-[#ece6d8]" },
  ];
  return (
    <span className={`flex overflow-hidden rounded-md ring-1 ring-line ${className}`}>
      {parts.map((p, i) => {
        const w = pct(p.n, all);
        return (
          <span key={i} style={{ width: `${w}%` }} className={`${p.bg} ${p.fg} grid place-items-center overflow-hidden font-mono text-[10.5px] font-semibold transition-[width] duration-500`}>
            {labels && w >= 14 ? `${w}%` : ""}
          </span>
        );
      })}
    </span>
  );
}

function Icon({ label, onClick, disabled, active, children }: { label: string; onClick: () => void; disabled?: boolean; active?: boolean; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`pressable grid h-10 w-10 shrink-0 place-items-center rounded-xl disabled:pointer-events-none disabled:opacity-35 ${
        active ? "bg-[rgb(241_205_118/0.16)] text-[#f1cd76]" : "bg-surface-2 text-muted hover:text-text"
      }`}
    >
      {children}
    </button>
  );
}
