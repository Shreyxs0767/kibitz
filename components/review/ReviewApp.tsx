"use client";

import { useMemo, useRef, useState } from "react";
import { buildReview, type Review } from "@/lib/analysis/review";
import { trackPieces } from "@/lib/board/pieces";
import { AnalysisCancelled, analyseGame, DEPTHS, StockfishEngine, type DepthName } from "@/lib/engine/engine";
import { parsePgn, type GameRecord } from "@/lib/game/parse";
import { OPERA_GAME } from "@/lib/game/samples";
import { loadOpeningBook } from "@/lib/openings/book";
import { DemoBoard } from "./DemoBoard";
import { Owl } from "./Owl";
import { BoardColumn, ReviewScreen } from "./ReviewScreen";

type Stage =
  | { kind: "input"; error?: string }
  | { kind: "analysing"; game: GameRecord; done: number; total: number }
  | { kind: "ready"; game: GameRecord; review: Review };

const DEPTH_INFO: Record<DepthName, string> = {
  fast: "Quick look",
  standard: "Recommended",
  deep: "Most accurate, slower",
};

export function ReviewApp() {
  const [stage, setStage] = useState<Stage>({ kind: "input" });
  const [pgn, setPgn] = useState("");
  const [depth, setDepth] = useState<DepthName>("standard");
  const engine = useRef<StockfishEngine | null>(null);
  const abort = useRef<AbortController | null>(null);

  async function start(text: string) {
    let game: GameRecord;
    try {
      game = parsePgn(text);
    } catch (e) {
      setStage({ kind: "input", error: (e as Error).message });
      return;
    }
    engine.current ??= new StockfishEngine();
    abort.current = new AbortController();
    const total = game.moves.length + (game.ending ? 0 : 1);
    setStage({ kind: "analysing", game, done: 0, total });
    try {
      const [analyses, book] = await Promise.all([
        analyseGame(engine.current, game, {
          depth: DEPTHS[depth],
          signal: abort.current.signal,
          onProgress: (done, t) => setStage({ kind: "analysing", game, done, total: t }),
        }),
        loadOpeningBook(),
      ]);
      setStage({ kind: "ready", game, review: buildReview(game, analyses, book) });
    } catch (e) {
      setStage(
        e instanceof AnalysisCancelled ? { kind: "input" } : { kind: "input", error: (e as Error).message },
      );
    }
  }

  if (stage.kind === "ready")
    return <ReviewScreen game={stage.game} review={stage.review} onNewGame={() => setStage({ kind: "input" })} />;

  if (stage.kind === "analysing")
    return <Analysing stage={stage} depth={depth} onCancel={() => abort.current?.abort()} />;

  return (
    <div className="grid w-full items-center gap-12 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16 lg:py-8">
      <div className="min-w-0">
        <p className="rise-in text-[13px] font-semibold uppercase tracking-[0.1em] text-accent">Free · Unlimited · Private</p>
        <h1 className="rise-in mt-3 max-w-[16ch] text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl" style={{ animationDelay: "60ms" }}>
          Find out what really happened in your game.
        </h1>
        <p className="rise-in mt-4 max-w-[52ch] text-[16px] leading-relaxed text-muted" style={{ animationDelay: "120ms" }}>
          Paste any game. Stockfish 19 checks every move right here on your device and Kibby explains each one
          in plain English. No account, no daily limit.
        </p>

        <form
          className="rise-in card mt-8 space-y-5 rounded-3xl p-4 sm:p-6"
          style={{ animationDelay: "180ms" }}
          onSubmit={(e) => {
            e.preventDefault();
            start(pgn);
          }}
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="pgn" className="text-[14px] font-semibold">
              Your game (PGN)
            </label>
            <textarea
              id="pgn"
              value={pgn}
              onChange={(e) => setPgn(e.target.value)}
              rows={6}
              placeholder={'[White "…"]\n[Black "…"]\n\n1. e4 e5 2. Nf3 …'}
              className="w-full resize-y rounded-2xl border border-line bg-surface-2 p-3.5 font-mono text-[13px] leading-relaxed outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)]"
              aria-invalid={!!stage.error}
              aria-describedby={stage.error ? "pgn-error" : "pgn-help"}
            />
            {stage.error ? (
              <p id="pgn-error" className="text-[13px]" style={{ color: "var(--l-blunder)" }}>
                {stage.error}
              </p>
            ) : (
              <p id="pgn-help" className="text-[13px] text-faint">
                On Chess.com: open the game, then Share → PGN → Copy.
              </p>
            )}
          </div>

          <fieldset>
            <legend className="mb-2 text-[14px] font-semibold">Depth</legend>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1">
              {(Object.keys(DEPTHS) as DepthName[]).map((d) => (
                <button
                  type="button"
                  key={d}
                  onClick={() => setDepth(d)}
                  aria-pressed={depth === d}
                  className={`pressable rounded-xl px-3 py-2 text-left ${
                    depth === d ? "bg-surface-3 shadow-[inset_0_1px_0_var(--highlight)]" : "hover:bg-surface-3/50"
                  }`}
                >
                  <span className="block text-[14px] font-semibold capitalize">{d}</span>
                  <span className="block text-[12px] text-faint">{DEPTH_INFO[d]}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={!pgn.trim()}
              className="pressable rounded-xl bg-accent px-5 py-3 text-[15px] font-semibold text-accent-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_10px_24px_-10px_var(--accent)] hover:brightness-105 disabled:opacity-40 disabled:shadow-none"
            >
              Review game
            </button>
            <button
              type="button"
              onClick={() => {
                setPgn(OPERA_GAME);
                start(OPERA_GAME);
              }}
              className="pressable rounded-xl px-4 py-3 text-[15px] font-medium text-muted hover:bg-surface-2 hover:text-text"
            >
              Try a famous game
            </button>
          </div>
        </form>
      </div>

      <div className="rise-in mx-auto w-full max-w-[440px] px-4 pb-8 lg:max-w-[520px]" style={{ animationDelay: "240ms" }}>
        <DemoBoard />
      </div>
    </div>
  );
}

/** While Stockfish works, the board plays through the game in step with it. */
function Analysing({
  stage,
  depth,
  onCancel,
}: {
  stage: Extract<Stage, { kind: "analysing" }>;
  depth: DepthName;
  onCancel: () => void;
}) {
  const { game, done, total } = stage;
  const frames = useMemo(() => trackPieces(game.startFen, game.moves.map((m) => m.uci)), [game]);
  const ply = Math.min(done, game.moves.length);
  const pct = total ? done / total : 0;
  const cm = game.moves[Math.min(done, game.moves.length - 1)];
  const current = done < game.moves.length ? `${Math.floor(cm.ply / 2) + 1}${cm.color === "w" ? "." : "…"}${cm.san}` : null;
  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_340px] md:gap-5 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-7">
      <section className="w-full md:max-w-[max(360px,calc(100dvh-10.75rem))] md:justify-self-end">
        <BoardColumn game={game} ply={ply} flipped={false} frames={frames} />
      </section>
      <aside className="card rounded-3xl p-5" aria-live="polite">
        <div className="flex items-center gap-3">
          <Owl mood="thinking" size={52} />
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-accent">Analysing · {depth}</p>
            <p className="mt-0.5 text-[18px] font-semibold tracking-tight">Kibby is studying your game</p>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-5">
          <ProgressRing value={pct} />
          <div>
            <p className="font-mono text-[28px] font-semibold leading-none tabular-nums">
              {Math.min(done + 1, total)}
              <span className="text-[16px] text-faint">/{total}</span>
            </p>
            <p className="mt-1.5 text-[13px] text-muted">positions checked</p>
            {current && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2 py-1 font-mono text-[12px] text-muted">
                now: <span className="font-semibold text-text">{current}</span>
              </p>
            )}
          </div>
        </div>

        <p className="mt-6 text-[13px] leading-relaxed text-muted">
          Stockfish 19 runs on your device, so nothing is uploaded and there&apos;s no limit on reviews.
        </p>
        <button
          onClick={onCancel}
          className="pressable mt-5 rounded-xl border border-line px-4 py-2 text-[14px] font-medium text-muted hover:bg-surface-2 hover:text-text"
        >
          Cancel
        </button>
      </aside>
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid h-[92px] w-[92px] shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value)}
          style={{ transition: "stroke-dashoffset 300ms var(--ease-out)", filter: "drop-shadow(0 0 6px var(--accent-soft))" }}
        />
      </svg>
      <span className="relative font-mono text-[15px] font-semibold tabular-nums">{Math.round(value * 100)}%</span>
    </div>
  );
}
