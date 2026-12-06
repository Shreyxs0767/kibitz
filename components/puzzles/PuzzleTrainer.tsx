"use client";

import { ArrowRight, ArrowSquareOut, Cube, Fire, Lightbulb, Lightning, Timer, Trophy } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Board } from "@/components/board/Board";
import { Coach } from "@/components/review/Coach";
import { useChessGame } from "@/hooks/useChessGame";
import type { Color } from "@/lib/analysis/types";
import { mistakesStore, ratePuzzle, statsStore, useStats } from "@/lib/profile";
import { fetchBatch, fetchDaily, fromMistake, isCorrect, themeName, type Puzzle } from "@/lib/puzzles/lichess";
import { play } from "@/lib/sound";

const noop = () => () => {};
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

const DASH_SECONDS = 180;
const DASH_PENALTY = 10;

type Phase = "intro" | "play" | "reply" | "wrong" | "solved";

/* ---------------------------------------------------------------- the board */

/**
 * Plays one puzzle: the opponent's setup move, then the user's moves with
 * automatic replies. `oneTry` (Puzzle Dash) ends the puzzle on the first miss.
 */
function PuzzleBoard({
  puzzle,
  tilt,
  oneTry = false,
  onFinish,
  onPhase,
  hint,
  reveal,
}: {
  puzzle: Puzzle;
  tilt: boolean;
  oneTry?: boolean;
  /** Called once: solved without a single miss or reveal? */
  onFinish: (clean: boolean) => void;
  onPhase: (p: Phase) => void;
  hint: boolean;
  reveal: number;
}) {
  const game = useChessGame(puzzle.fenBefore);
  const [phase, setPhaseState] = useState<Phase>(puzzle.setup ? "intro" : "play");
  const [step, setStep] = useState(0);
  const [wrongAt, setWrongAt] = useState<string | null>(null);
  const [missed, setMissed] = useState(false);
  const user: Color = (puzzle.fenBefore.split(" ")[1] === "w") === !!puzzle.setup ? "b" : "w";

  const setPhase = (p: Phase) => {
    setPhaseState(p);
    onPhase(p);
  };

  // The opponent's setup move, after a beat so you see what happened
  useEffect(() => {
    if (!puzzle.setup) return;
    const t = setTimeout(() => {
      game.apply(puzzle.setup!);
      setPhase("play");
    }, 650);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per puzzle (the board is keyed by puzzle)
  }, []);

  // Opponent replies and taking back a wrong move, each after a short pause
  useEffect(() => {
    if (phase === "reply") {
      const t = setTimeout(() => {
        game.apply(puzzle.solution[step]);
        setStep(step + 1);
        setPhase("play");
      }, 420);
      return () => clearTimeout(t);
    }
    if (phase === "wrong" && !oneTry) {
      const t = setTimeout(() => {
        game.undo(1);
        setWrongAt(null);
        setPhase("play");
      }, 750);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- driven by phase changes only
  }, [phase, game.fen]);

  const onUserMove = (uci: string, revealed = false) => {
    if (!isCorrect(puzzle, step, game.fen, uci)) {
      setMissed(true);
      setWrongAt(uci.slice(2, 4));
      setTimeout(() => play("wrong"), 120);
      setPhase("wrong");
      if (oneTry) onFinish(false);
      return;
    }
    const next = step + 1;
    setStep(next);
    if (next >= puzzle.solution.length) {
      setTimeout(() => play("correct"), 120);
      setPhase("solved");
      onFinish(!missed && !revealed);
    } else setPhase("reply");
  };

  // "Show solution": play the user's next move for them
  const lastReveal = useRef(reveal);
  useEffect(() => {
    if (reveal === lastReveal.current || phase !== "play") return;
    lastReveal.current = reveal;
    setMissed(true);
    const uci = puzzle.solution[step];
    game.apply(uci);
    onUserMove(uci, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the reveal counter bumps
  }, [reveal]);

  const nextUci = puzzle.solution[step];
  const marks = [
    ...(hint && phase === "play" && nextUci ? [{ square: nextUci.slice(0, 2), color: "rgb(241 205 118 / 0.75)" }] : []),
    ...(wrongAt ? [{ square: wrongAt, color: "var(--l-blunder)" }] : []),
    ...(phase === "solved" && game.lastMove ? [{ square: game.lastMove.to, color: "var(--l-best)" }] : []),
  ];

  return (
    <div className="board-3d-stage">
      <div
        className={`${tilt ? "board-3d" : "board-flat"} rounded-[14px] p-[5px] shadow-[0_1px_0_var(--highlight)_inset,0_30px_60px_-24px_rgb(0_0_0/0.75)]`}
        style={{ background: "var(--board-frame)" }}
      >
        <Board
          pieces={game.pieces}
          flipped={user === "b"}
          lastMove={game.lastMove}
          check={game.check}
          marks={marks}
          input={phase === "play" ? game.inputFor([user], (u) => onUserMove(u)) : null}
          promotion={
            game.promo ? { square: game.promo.to, color: user, onPick: (p) => game.promote(p, (u) => onUserMove(u)), onCancel: game.cancelPromo } : null
          }
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- the trainer */

export function PuzzleTrainer({ mode }: { mode: string }) {
  const mounted = useMounted();
  if (!mounted) return <div className="skeleton mx-auto aspect-square w-full max-w-[560px] rounded-[18px]" />;
  if (mode === "dash") return <Dash />;
  return <Trainer mode={mode} />;
}

function Trainer({ mode }: { mode: string }) {
  const stats = useStats();
  const [queue, setQueue] = useState<Puzzle[]>(() =>
    mode === "mistakes"
      ? [...mistakesStore.get()].sort((a, b) => Number(!!a.solved) - Number(!!b.solved)).map(fromMistake)
      : [],
  );
  const [idx, setIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("intro");
  const [result, setResult] = useState<boolean | null>(null);
  const [delta, setDelta] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const [reveal, setReveal] = useState(0);
  const [tilt, setTilt] = useState(false);
  const puzzle = queue[idx] as Puzzle | undefined;

  // Lichess puzzles: today's daily first, then themed batches, topped up as you go
  const loading = useRef(false);
  useEffect(() => {
    if (mode === "mistakes" || loading.current || queue.length - idx > 2) return;
    loading.current = true;
    const ac = new AbortController();
    const angle = mode === "daily" ? "mix" : mode;
    (async () => {
      try {
        const more = mode === "daily" && queue.length === 0 ? [await fetchDaily(ac.signal), ...(await fetchBatch(angle, 10, ac.signal))] : await fetchBatch(angle, 15, ac.signal);
        setQueue((q) => [...q, ...more.filter((p) => !q.some((x) => x.id === p.id))]);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError((e as Error).message);
      } finally {
        if (!ac.signal.aborted) loading.current = false;
      }
    })();
    return () => {
      ac.abort();
      loading.current = false;
    };
  }, [mode, idx, queue.length]);

  const finish = (clean: boolean) => {
    if (!puzzle) return;
    setResult(clean);
    if (puzzle.source === "lichess" && puzzle.rating) {
      const before = statsStore.get().puzzleRating;
      ratePuzzle(puzzle.rating, clean);
      setDelta(statsStore.get().puzzleRating - before);
    } else {
      setDelta(null);
      if (clean) mistakesStore.set((list) => list.map((m) => (m.id === puzzle.id ? { ...m, solved: true } : m)));
    }
  };

  const next = () => {
    play("click");
    setIdx((i) => i + 1);
    setResult(null);
    setDelta(null);
    setHint(false);
    setPhase("intro");
  };

  const title = mode === "daily" ? "Daily puzzle" : mode === "mistakes" ? "Your mistakes" : themeName(mode);
  const sideToFind = puzzle ? ((puzzle.fenBefore.split(" ")[1] === "w") === !!puzzle.setup ? "Black" : "White") : "";

  if (mode === "mistakes" && queue.length === 0)
    return (
      <Empty
        title="No mistakes saved yet."
        body="Review one of your games. Every mistake and blunder you make becomes a puzzle here, so you can fix it for good."
      />
    );

  const owl = result === true ? "delighted" : result === false || phase === "wrong" ? "worried" : phase === "solved" ? "happy" : "thinking";
  const headline =
    result === true
      ? "Solved!"
      : result === false
        ? "Solved, with help"
        : phase === "wrong"
          ? "Not that one."
          : phase === "intro"
            ? "Watch the last move…"
            : `Find the best move for ${sideToFind}.`;

  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_340px] md:gap-6">
      <section className="mx-auto w-full md:max-w-[max(360px,calc(100dvh-8rem))]">
        {puzzle ? (
          <PuzzleBoard
            key={puzzle.id}
            puzzle={puzzle}
            tilt={tilt}
            onFinish={finish}
            onPhase={setPhase}
            hint={hint}
            reveal={reveal}
          />
        ) : error ? (
          <Empty title="Couldn't load puzzles." body={error} />
        ) : (
          <div className="skeleton aspect-square w-full rounded-[18px]" />
        )}
      </section>

      <aside className="md:relative md:self-stretch">
        <div className="flex flex-col gap-3.5 rounded-[26px] border border-line bg-surface p-4 shadow-[var(--shadow)] md:absolute md:inset-0">
          <div className="flex items-center justify-between">
            <div>
              <Link href="/puzzles" className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#f1cd76] hover:underline">
                Puzzles
              </Link>
              <h1 className="font-serif text-[26px] font-medium leading-tight">{title}</h1>
            </div>
            <div className="text-right">
              <p className="font-mono text-[22px] font-semibold tabular-nums">{stats.puzzleRating}</p>
              <AnimatePresence mode="popLayout">
                {delta !== null ? (
                  <motion.p
                    key="d"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="font-mono text-[12px] font-semibold"
                    style={{ color: delta >= 0 ? "var(--l-best)" : "var(--l-blunder)" }}
                  >
                    {delta >= 0 ? "+" : ""}
                    {delta}
                  </motion.p>
                ) : (
                  <motion.p key="r" className="text-[11px] uppercase tracking-[0.08em] text-faint">
                    Your rating
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl bg-surface-2 p-3.5">
            <Coach mood={owl} size={52} />
            <div className="min-w-0 flex-1">
              <AnimatePresence mode="wait">
                <motion.p
                  key={headline}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="text-[17px] font-semibold leading-snug tracking-tight"
                  style={{ color: result === true ? "var(--l-best)" : phase === "wrong" ? "var(--l-blunder)" : undefined }}
                >
                  {headline}
                </motion.p>
              </AnimatePresence>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                {puzzle?.note ??
                  (puzzle?.rating ? `Puzzle rated ${result === null ? "…" : puzzle.rating} · ${puzzle.themes.slice(0, 2).map(themeName).join(", ")}` : "")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[13px] text-muted">
            <Fire size={16} weight="fill" className="text-[#f0a07a]" />
            Streak <span className="font-mono font-semibold text-text">{stats.streak}</span>
            <span className="mx-1 h-3 w-px bg-line-strong" />
            <Trophy size={15} weight="fill" className="text-[#f1cd76]" />
            Solved <span className="font-mono font-semibold text-text">{stats.puzzlesSolved}</span>
          </div>

          <div className="mt-auto space-y-2">
            {result === null ? (
              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => (play("click"), setHint(true))} disabled={phase !== "play" || hint} className="btn btn-ghost h-11 text-[13px]">
                  <Lightbulb size={16} weight="bold" /> Hint
                </button>
                <button onClick={() => setReveal((r) => r + 1)} disabled={phase !== "play"} className="btn btn-ghost h-11 text-[13px]">
                  Solution
                </button>
                <button onClick={() => setTilt((v) => !v)} aria-pressed={tilt} className={`btn h-11 text-[13px] ${tilt ? "btn-gold" : "btn-ghost"}`}>
                  <Cube size={16} weight={tilt ? "fill" : "bold"} /> 3D
                </button>
              </div>
            ) : (
              <>
                <button onClick={next} disabled={idx + 1 >= queue.length && mode === "mistakes"} className="btn btn-gold h-12 w-full text-[15px]">
                  {idx + 1 >= queue.length && mode === "mistakes" ? "All done" : "Next puzzle"} <ArrowRight size={17} weight="bold" />
                </button>
                {puzzle?.url && (
                  <a href={puzzle.url} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 py-1 text-[12.5px] text-muted hover:text-text">
                    View on Lichess <ArrowSquareOut size={13} />
                  </a>
                )}
              </>
            )}
            {mode === "mistakes" && (
              <p className="text-center text-[12px] text-faint">
                {idx + 1} of {queue.length}
              </p>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

/* --------------------------------------------------------------- the dash */

function Dash() {
  const stats = useStats();
  const [state, setState] = useState<"ready" | "loading" | "running" | "over">("ready");
  const [queue, setQueue] = useState<Puzzle[]>([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [newBest, setNewBest] = useState(false);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));

  const start = async () => {
    play("start");
    setState("loading");
    setError(null);
    try {
      const batch = await fetchBatch("mix", 50);
      // Easiest first, like a staircase
      setQueue(batch.sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0)));
      setIdx(0);
      setScore(0);
      setMisses(0);
      setNewBest(false);
      const t = Date.now();
      setNow(t);
      setEndsAt(t + DASH_SECONDS * 1000);
      setState("running");
    } catch (e) {
      setError((e as Error).message);
      setState("ready");
    }
  };

  // Clock
  useEffect(() => {
    if (state !== "running") return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [state]);

  const over = state === "running" && (left === 0 || idx >= queue.length);
  useEffect(() => {
    if (!over) return;
    const best = statsStore.get().bestDash;
    const isBest = score > best;
    if (isBest) statsStore.set((s) => ({ ...s, bestDash: score }));
    play(isBest ? "sparkle" : "end");
    // Deferred so it isn't a synchronous state change inside the effect
    const t = setTimeout(() => {
      setNewBest(isBest);
      setState("over");
    }, 0);
    return () => clearTimeout(t);
  }, [over, score]);

  const finish = (clean: boolean) => {
    if (clean) setScore((s) => s + 1);
    else {
      setMisses((m) => m + 1);
      setEndsAt((e) => e - DASH_PENALTY * 1000);
    }
    setTimeout(() => setIdx((i) => i + 1), clean ? 350 : 650);
  };

  if (state !== "running")
    return (
      <div className="mx-auto grid w-full max-w-[920px] items-center gap-8 py-6 md:grid-cols-[1fr_1fr]">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f1cd76]">Puzzle Dash</p>
          <h1 className="mt-2 font-serif text-[44px] font-medium leading-[1.03] tracking-tight">
            {state === "over" ? (newBest ? "New personal best!" : "Time!") : "Three minutes. Go."}
          </h1>
          <p className="mt-3 max-w-[40ch] text-[15px] leading-relaxed text-muted">
            Solve as many puzzles as you can. They start easy and get harder. A wrong move costs {DASH_PENALTY} seconds.
          </p>
          {error && (
            <p role="alert" className="mt-3 text-[13px] text-[var(--l-blunder)]">
              {error}
            </p>
          )}
          <button onClick={start} disabled={state === "loading"} className="btn btn-gold mt-7 h-13 px-7 py-3.5 text-[16px]">
            <Lightning size={18} weight="fill" /> {state === "loading" ? "Loading…" : state === "over" ? "Play again" : "Start the dash"}
          </button>
        </div>
        <div className="glass relative overflow-hidden rounded-[30px] p-8 text-center">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgb(241_205_118/0.35),transparent_70%)]" />
          <p className="relative text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{state === "over" ? "Your score" : "Your best"}</p>
          <motion.p
            key={state}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", bounce: 0.45, duration: 0.6 }}
            className="relative mt-2 font-mono text-[88px] font-semibold leading-none tabular-nums text-[#f1cd76]"
          >
            {state === "over" ? score : stats.bestDash}
          </motion.p>
          {state === "over" && (
            <p className="relative mt-3 text-[14px] text-muted">
              {misses} {misses === 1 ? "miss" : "misses"} · best {stats.bestDash}
            </p>
          )}
        </div>
      </div>
    );

  const puzzle = queue[idx];
  const urgent = left <= 20;
  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_300px] md:gap-6">
      <section className="mx-auto w-full md:max-w-[max(360px,calc(100dvh-8rem))]">
        {puzzle && <PuzzleBoard key={puzzle.id} puzzle={puzzle} tilt={false} oneTry onFinish={finish} onPhase={() => {}} hint={false} reveal={0} />}
      </section>
      <aside className="glass flex flex-col items-center gap-5 rounded-[26px] p-6 text-center">
        <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.1em] text-muted">
          <Timer size={16} weight="bold" /> Time left
        </div>
        <motion.p
          animate={urgent ? { scale: [1, 1.06, 1] } : { scale: 1 }}
          transition={urgent ? { duration: 1, repeat: Infinity } : {}}
          className="font-mono text-[64px] font-semibold leading-none tabular-nums"
          style={{ color: urgent ? "var(--l-blunder)" : undefined }}
        >
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </motion.p>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
          <div className="h-full rounded-full bg-[#f1cd76] transition-[width] duration-300" style={{ width: `${(left / DASH_SECONDS) * 100}%` }} />
        </div>
        <div className="grid w-full grid-cols-2 gap-2">
          <div className="rounded-2xl bg-surface-2 p-3">
            <motion.p key={score} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="font-mono text-[30px] font-semibold text-[var(--l-best)]">
              {score}
            </motion.p>
            <p className="text-[11px] uppercase tracking-[0.08em] text-faint">Solved</p>
          </div>
          <div className="rounded-2xl bg-surface-2 p-3">
            <p className="font-mono text-[30px] font-semibold text-[var(--l-blunder)]">{misses}</p>
            <p className="text-[11px] uppercase tracking-[0.08em] text-faint">Missed</p>
          </div>
        </div>
        {puzzle?.rating && <p className="text-[12.5px] text-muted">This one is rated {puzzle.rating}</p>}
      </aside>
    </div>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="glass mx-auto mt-8 max-w-[520px] rounded-[28px] p-8 text-center">
      <div className="flex justify-center">
        <Coach mood="thinking" size={72} />
      </div>
      <h2 className="mt-4 font-serif text-[28px] font-medium">{title}</h2>
      <p className="mx-auto mt-2 max-w-[40ch] text-[14.5px] leading-relaxed text-muted">{body}</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link href="/review" className="btn btn-gold h-11 px-5 text-[14px]">
          Review a game
        </Link>
        <Link href="/puzzles" className="btn btn-ghost h-11 px-5 text-[14px]">
          All puzzles
        </Link>
      </div>
    </div>
  );
}
