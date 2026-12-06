"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { mistakesFrom } from "@/lib/analysis/mistakes";
import { buildReview, type Review } from "@/lib/analysis/review";
import { HANDOFF_KEY } from "@/lib/handoff";
import { profileStore, saveMistakes, statsStore } from "@/lib/profile";
import { play } from "@/lib/sound";
import { trackPieces } from "@/lib/board/pieces";
import { AnalysisCancelled, analyseGame, DEPTHS, StockfishEngine, type DepthName } from "@/lib/engine/engine";
import { parsePgn, type GameRecord } from "@/lib/game/parse";
import { OPERA_GAME } from "@/lib/game/samples";
import { loadOpeningBook } from "@/lib/openings/book";
import type { Color } from "@/lib/analysis/types";
import { DemoBoard } from "./DemoBoard";
import { ImportPanel } from "./ImportPanel";
import { Coach } from "./Coach";
import { BoardColumn, ReviewScreen } from "./ReviewScreen";

type Stage =
  | { kind: "input"; error?: string }
  | { kind: "analysing"; game: GameRecord; flipped: boolean; done: number; total: number }
  | { kind: "ready"; game: GameRecord; flipped: boolean; review: Review };

const DEPTH_INFO: Record<DepthName, string> = {
  fast: "Quick look",
  standard: "Recommended",
  deep: "Most accurate, slower",
};

export function ReviewApp() {
  const [stage, setStage] = useState<Stage>({ kind: "input" });
  const [depth, setDepth] = useState<DepthName>("standard");
  const engine = useRef<StockfishEngine | null>(null);
  const abort = useRef<AbortController | null>(null);

  // A game sent from another page (Home's "Analyze", Play's "Review this game")
  const handedOff = useRef(false);
  useEffect(() => {
    if (handedOff.current) return;
    handedOff.current = true;
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return;
    sessionStorage.removeItem(HANDOFF_KEY);
    try {
      const { pgn, side } = JSON.parse(raw) as { pgn: string; side: Color | null };
      void start(pgn, side);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on arrival
  }, []);

  async function start(text: string, side: Color | null) {
    const flipped = side === "b";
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
    setStage({ kind: "analysing", game, flipped, done: 0, total });
    try {
      const [analyses, book] = await Promise.all([
        analyseGame(engine.current, game, {
          depth: DEPTHS[depth],
          signal: abort.current.signal,
          onProgress: (done, t) => setStage({ kind: "analysing", game, flipped, done, total: t }),
        }),
        loadOpeningBook(),
      ]);
      const review = buildReview(game, analyses, book);
      setStage({ kind: "ready", game, flipped, review });
      play("sparkle");
      // Your own mistakes become puzzles. If we can't tell which side was you, keep both.
      const p = profileStore.get();
      const names = [p.chesscom, p.lichess, p.displayName].filter(Boolean).map((n) => n!.toLowerCase());
      const mine: Color[] = side
        ? [side]
        : (["w", "b"] as Color[]).filter((c) => names.includes((game.headers[c === "w" ? "White" : "Black"] ?? "").toLowerCase()));
      const title = `${game.headers.White ?? "White"} vs ${game.headers.Black ?? "Black"}`;
      saveMistakes(mistakesFrom(review, title, mine.length ? mine : ["w", "b"]));
      statsStore.set((s) => ({ ...s, reviews: s.reviews + 1 }));
    } catch (e) {
      setStage(
        e instanceof AnalysisCancelled ? { kind: "input" } : { kind: "input", error: (e as Error).message },
      );
    }
  }

  if (stage.kind === "ready")
    return <ReviewScreen game={stage.game} review={stage.review} initialFlipped={stage.flipped} onNewGame={() => setStage({ kind: "input" })} />;

  if (stage.kind === "analysing")
    return <Analysing stage={stage} depth={depth} onCancel={() => abort.current?.abort()} />;

  return (
    <div className="grid w-full items-center gap-12 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16 lg:py-8">
      <div className="min-w-0">
        <p className="rise-in inline-flex rounded-full border border-line bg-surface-2 px-3 py-1 text-[12px] font-semibold text-muted">
          Unlimited · No daily cap
        </p>
        <h1 className="rise-in mt-4 max-w-[16ch] font-serif text-4xl font-medium leading-[1.05] tracking-tight md:text-[52px]" style={{ animationDelay: "60ms" }}>
          Free Game Review
        </h1>
        <p className="rise-in mt-4 max-w-[52ch] text-[16px] leading-relaxed text-muted" style={{ animationDelay: "120ms" }}>
          Bring a game from Chess.com, Lichess or a PGN. Stockfish 19 checks every move right here on your
          device and Kibby explains each one in plain English. No account, no daily limit.
        </p>

        <div className="rise-in card mt-8 rounded-3xl p-4 sm:p-6" style={{ animationDelay: "180ms" }}>
          <ImportPanel onReview={(text, side) => start(text, side)} error={stage.error}>
            <fieldset className="border-t border-line pt-5">
              <legend className="sr-only">Depth</legend>
              <p aria-hidden className="mb-2 text-[14px] font-semibold">
                Depth
              </p>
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
            <p className="text-[13px] text-faint">
              No game handy?{" "}
              <button
                type="button"
                onClick={() => start(OPERA_GAME, null)}
                className="font-semibold text-accent underline-offset-4 hover:underline"
              >
                Try a famous game
              </button>
            </p>
          </ImportPanel>
        </div>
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
      <section className="w-full md:max-w-[max(360px,calc(100dvh-7.75rem))] md:justify-self-end">
        <BoardColumn game={game} ply={ply} flipped={stage.flipped} frames={frames} />
      </section>
      <aside className="card rounded-3xl p-5" aria-live="polite">
        <div className="flex items-center gap-3">
          <Coach mood="thinking" size={52} />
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
