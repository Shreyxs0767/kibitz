"use client";

import { ArrowRight, ExternalLink as ArrowSquareOut, Check, Box as Cube, Flame as Fire, Heart, Lightbulb, Zap as Lightning, Shuffle, Timer, Trophy, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Board } from "@/components/board/Board";
import { MiniBoard } from "@/components/board/MiniBoard";
import { Coach } from "@/components/review/Coach";
import { useChessGame } from "@/hooks/useChessGame";
import type { Color } from "@/lib/analysis/types";
import { mistakesStore, ratePuzzle, statsStore, trainingStore, useStats, useTraining } from "@/lib/profile";
import {
  answerSan,
  explain,
  fetchBatch,
  fetchDaily,
  fetchSmart,
  fromMistake,
  isCorrect,
  mainTheme,
  puzzleFen,
  recordThemes,
  THEMES,
  themeName,
  weakestThemes,
  type Puzzle,
} from "@/lib/puzzles/lichess";
import { play } from "@/lib/sound";

const noop = () => () => {};
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

const DASH_PENALTY = 10;
const LIVES = 3;

/** One finished puzzle in a session, for the review at the end. */
type Done = { puzzle: Puzzle; clean: boolean; ms: number };

/** Marks a mistake solved, or counts a Lichess puzzle toward your theme scores. */
function credit(p: Puzzle, clean: boolean) {
  if (p.source === "lichess") recordThemes(p.themes, clean);
  else if (clean) mistakesStore.set((list) => list.map((m) => (m.id === p.id ? { ...m, solved: true } : m)));
}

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
        className={`board-flat rounded-[14px] p-[5px] shadow-[0_1px_0_var(--highlight)_inset,0_30px_60px_-24px_rgb(0_0_0/0.75)]`}
        style={{ background: "var(--board-frame)" }}
      >
        <Board
          view3d={tilt}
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
  if (mode === "dash") return <Dash seconds={180} />;
  if (mode === "smart-dash") return <Dash seconds={120} smart />;
  if (mode === "smart") return <SmartShuffle />;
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
  // Puzzles finished in this visit, newest first: fills the side panel and shows how the session is going
  const [session, setSession] = useState<{ n: number; rating: number | null; clean: boolean }[]>([]);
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
    setSession((s) => [{ n: s.length + 1, rating: puzzle.rating, clean }, ...s]);
    if (puzzle.source === "lichess" && puzzle.rating) {
      const before = statsStore.get().puzzleRating;
      ratePuzzle(puzzle.rating, clean);
      recordThemes(puzzle.themes, clean);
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
        <div className="flex flex-col gap-3.5 panel p-4 md:absolute md:inset-0">
          <div className="flex items-center justify-between">
            <div>
              <Link href="/puzzles" className="text-[13px] text-muted hover:text-text">
                Puzzles
              </Link>
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] leading-tight">{title}</h1>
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
              {result === false && puzzle && (
                <p className="mt-1.5 text-[13px] leading-relaxed text-text">
                  The answer starts with <span className="font-mono font-semibold text-[var(--l-best)]">{answerSan(puzzle)}</span>.{" "}
                  {puzzle.source === "lichess" && explain(puzzle)}
                </p>
              )}
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                {puzzle?.note ??
                  (puzzle?.rating ? `Puzzle rated ${result === null ? "…" : puzzle.rating} · ${puzzle.themes.slice(0, 2).map(themeName).join(", ")}` : "")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[13px] text-muted">
            <Fire size={16} className="text-ember" />
            Streak <span className="font-mono font-semibold text-text">{stats.streak}</span>
            <span className="mx-1 h-3 w-px bg-line-strong" />
            <Trophy size={15} className="text-gold" />
            Solved <span className="font-mono font-semibold text-text">{stats.puzzlesSolved}</span>
          </div>

          {THEMES.find((t) => t.id === mode && t.group) && (
            <div className="rounded-2xl border border-line bg-[var(--primary-soft)] p-3.5">
              <p className="text-[12px] font-medium text-faint">About this theme</p>
              <p className="mt-1 text-[14px] leading-relaxed text-muted">{THEMES.find((t) => t.id === mode)!.blurb}</p>
            </div>
          )}

          <div className="flex min-h-[140px] flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-[var(--primary-soft)]">
            <div className="flex items-center justify-between px-3.5 pb-2 pt-3">
              <p className="text-[12px] font-medium text-faint">This session</p>
              {session.length > 0 && (
                <p className="font-mono text-[12px] text-muted">
                  {session.filter((x) => x.clean).length}/{session.length} solved
                </p>
              )}
            </div>
            {session.length === 0 ? (
              <p className="px-3.5 pb-3.5 text-[13.5px] leading-relaxed text-muted">Each puzzle you finish lands here, with a tick or a cross.</p>
            ) : (
              <ul className="quiet-scroll min-h-0 flex-1 divide-y divide-line overflow-y-auto">
                {session.map((x) => (
                  <li key={x.n} className="flex items-center gap-3 px-3.5 py-2 text-[13.5px]">
                    <span
                      className="grid h-6 w-6 place-items-center rounded-full"
                      style={{ background: `color-mix(in srgb, ${x.clean ? "var(--l-best)" : "var(--l-blunder)"} 18%, transparent)`, color: x.clean ? "var(--l-best)" : "var(--l-blunder)" }}
                    >
                      {x.clean ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                    </span>
                    <span className="flex-1">Puzzle {x.n}</span>
                    {x.rating && <span className="font-mono text-[12.5px] tabular-nums text-muted">{x.rating}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            {result === null ? (
              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => (play("click"), setHint(true))} disabled={phase !== "play" || hint} className="btn btn-ghost h-11 text-[13px]">
                  <Lightbulb size={16} /> Hint
                </button>
                <button onClick={() => setReveal((r) => r + 1)} disabled={phase !== "play"} className="btn btn-ghost h-11 text-[13px]">
                  Solution
                </button>
                <button onClick={() => setTilt((v) => !v)} aria-pressed={tilt} className={`btn h-11 text-[13px] ${tilt ? "btn-primary" : "btn-ghost"}`}>
                  <Cube size={16} strokeWidth={tilt ? 2.5 : 2} /> 3D
                </button>
              </div>
            ) : (
              <>
                <button onClick={next} disabled={idx + 1 >= queue.length && mode === "mistakes"} className="btn btn-primary h-12 w-full text-[15px]">
                  {idx + 1 >= queue.length && mode === "mistakes" ? "All done" : "Next puzzle"} <ArrowRight size={17} />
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

/** Puzzle Dash (3 min, any theme) and Smart Dash (2 min, built from your weak spots). */
function Dash({ seconds, smart = false }: { seconds: number; smart?: boolean }) {
  const stats = useStats();
  const training = useTraining();
  const best = smart ? training.bestSmartDash : stats.bestDash;
  const [state, setState] = useState<"ready" | "loading" | "running" | "over">("ready");
  const [queue, setQueue] = useState<Puzzle[]>([]);
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [newBest, setNewBest] = useState(false);
  const shownAt = useRef(0);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const score = done.filter((d) => d.clean).length;
  const misses = done.length - score;

  const start = async () => {
    play("start");
    setState("loading");
    setError(null);
    try {
      // Easiest first, like a staircase
      const batch = smart ? await fetchSmart() : (await fetchBatch("mix", 50)).sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0));
      setQueue(batch);
      setIdx(0);
      setDone([]);
      setNewBest(false);
      const t = Date.now();
      shownAt.current = t;
      setNow(t);
      setEndsAt(t + seconds * 1000);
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

  // Smart Dash: top the queue up before it runs dry
  const topping = useRef(false);
  useEffect(() => {
    if (!smart || state !== "running" || topping.current || queue.length - idx > 3) return;
    topping.current = true;
    fetchSmart(undefined, new Set(queue.map((p) => p.id)))
      .then((more) => setQueue((q) => [...q, ...more]), () => {})
      .finally(() => (topping.current = false));
  }, [smart, state, idx, queue]);

  const over = state === "running" && (left === 0 || idx >= queue.length);
  useEffect(() => {
    if (!over) return;
    const isBest = score > best;
    if (isBest) {
      if (smart) trainingStore.set((t) => ({ ...t, bestSmartDash: score }));
      else statsStore.set((s) => ({ ...s, bestDash: score }));
    }
    play(isBest ? "sparkle" : "end");
    // Deferred so it isn't a synchronous state change inside the effect
    const t = setTimeout(() => {
      setNewBest(isBest);
      setState("over");
    }, 0);
    return () => clearTimeout(t);
  }, [over, score, best, smart]);

  const finish = (clean: boolean) => {
    const puzzle = queue[idx];
    setDone((d) => [...d, { puzzle, clean, ms: Date.now() - shownAt.current }]);
    credit(puzzle, clean);
    if (!clean) setEndsAt((e) => e - DASH_PENALTY * 1000);
    setTimeout(
      () => {
        shownAt.current = Date.now();
        setIdx((i) => i + 1);
      },
      clean ? 350 : 650,
    );
  };

  const name = smart ? "Smart Dash" : "Puzzle Dash";
  const minutes = seconds / 60 === 2 ? "Two" : "Three";

  if (state !== "running")
    return (
      <div className="mx-auto w-full max-w-[980px] py-6">
        <div className="grid items-center gap-8 md:grid-cols-[1fr_1fr]">
          <div>
            <p className="text-[14px] text-muted">{name}</p>
            <h1 className="page-title mt-1">
              {state === "over" ? (newBest ? "New personal best!" : "Time!") : `${minutes} minutes. Go.`}
            </h1>
            <p className="mt-1 max-w-[42ch] text-[15px] leading-relaxed text-muted">
              {smart
                ? `Solve as many as you can. The puzzles come from the themes you miss most and from your own games. A wrong move costs ${DASH_PENALTY} seconds.`
                : `Solve as many puzzles as you can. They start easy and get harder. A wrong move costs ${DASH_PENALTY} seconds.`}
            </p>
            {error && (
              <p role="alert" className="mt-3 text-[13px] text-[var(--l-blunder)]">
                {error}
              </p>
            )}
            <button onClick={start} disabled={state === "loading"} className="btn btn-primary mt-7 h-13 px-7 py-3.5 text-[16px]">
              <Lightning size={18} /> {state === "loading" ? "Loading…" : state === "over" ? "Play again" : `Start the ${smart ? "Smart Dash" : "dash"}`}
            </button>
          </div>
          <div className="glass relative overflow-hidden rounded-xl p-8 text-center">
            <p className="relative text-[12px] font-medium text-muted">{state === "over" ? "Your score" : "Your best"}</p>
            <motion.p
              key={state}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", bounce: 0.45, duration: 0.6 }}
              className="relative mt-2 font-mono text-[88px] font-semibold leading-none tabular-nums text-gold"
            >
              {state === "over" ? score : best}
            </motion.p>
            {state === "over" && (
              <p className="relative mt-3 text-[14px] text-muted">
                {misses} {misses === 1 ? "miss" : "misses"} · best {best}
                {score > 0 && ` · ${avgSeconds(done)}s per solve`}
              </p>
            )}
          </div>
        </div>
        {state === "over" && <SessionReview done={done} />}
      </div>
    );

  const puzzle = queue[idx];
  const urgent = left <= 20;
  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_300px] md:gap-6">
      <section className="mx-auto w-full md:max-w-[max(360px,calc(100dvh-8rem))]">
        {puzzle && <PuzzleBoard key={puzzle.id} puzzle={puzzle} tilt={false} oneTry onFinish={finish} onPhase={() => {}} hint={false} reveal={0} />}
      </section>
      <aside className="glass flex flex-col items-center gap-5 rounded-xl p-6 text-center">
        <div className="flex items-center gap-2 text-[13px] font-medium text-muted">
          <Timer size={16} /> Time left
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
          <div className="h-full rounded-full bg-text transition-[width] duration-300" style={{ width: `${(left / seconds) * 100}%` }} />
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
        {puzzle && <p className="text-[12.5px] text-muted">{puzzle.source === "mistake" ? "From one of your games" : puzzle.rating ? `This one is rated ${puzzle.rating}` : ""}</p>}
      </aside>
    </div>
  );
}

const avgSeconds = (done: Done[]) => {
  const solved = done.filter((d) => d.clean);
  return (solved.reduce((t, d) => t + d.ms, 0) / solved.length / 1000).toFixed(1);
};

/* ------------------------------------------------------- the smart shuffle */

/** Puzzles picked from your mistakes and weak themes. Three misses and the run ends. */
function SmartShuffle() {
  const training = useTraining();
  const weak = weakestThemes(training.themes);
  const open = mistakesStore.get().filter((m) => !m.solved).length;
  const [state, setState] = useState<"ready" | "loading" | "running" | "over">("ready");
  const [queue, setQueue] = useState<Puzzle[]>([]);
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [missed, setMissed] = useState<Puzzle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newBest, setNewBest] = useState(false);
  const shownAt = useRef(0);
  const lives = LIVES - done.filter((d) => !d.clean).length;
  const score = done.filter((d) => d.clean).length;

  const start = async () => {
    play("start");
    setState("loading");
    setError(null);
    try {
      const batch = await fetchSmart();
      if (!batch.length) throw new Error("No puzzles came back. Try again in a moment.");
      setQueue(batch);
      setIdx(0);
      setDone([]);
      setMissed(null);
      setNewBest(false);
      shownAt.current = Date.now();
      setState("running");
    } catch (e) {
      setError((e as Error).message);
      setState("ready");
    }
  };

  // Top the queue up before it runs dry
  const topping = useRef(false);
  useEffect(() => {
    if (state !== "running" || topping.current || queue.length - idx > 3) return;
    topping.current = true;
    fetchSmart(undefined, new Set(queue.map((p) => p.id)))
      .then((more) => setQueue((q) => [...q, ...more]), () => {})
      .finally(() => (topping.current = false));
  }, [state, idx, queue]);

  const end = () => {
    const isBest = score > trainingStore.get().bestShuffle;
    if (isBest) trainingStore.set((t) => ({ ...t, bestShuffle: score }));
    setNewBest(isBest);
    play(isBest ? "sparkle" : "end");
    setState("over");
  };

  const advance = () => {
    setMissed(null);
    shownAt.current = Date.now();
    setIdx((i) => i + 1);
  };

  const finish = (clean: boolean) => {
    const puzzle = queue[idx];
    setDone((d) => [...d, { puzzle, clean, ms: Date.now() - shownAt.current }]);
    credit(puzzle, clean);
    if (clean) setTimeout(advance, 450);
    else setMissed(puzzle); // pause on a miss so the answer can be read
  };

  if (state !== "running")
    return (
      <div className="mx-auto w-full max-w-[980px] py-6">
        <div className="grid items-center gap-8 md:grid-cols-[1fr_1fr]">
          <div>
            <p className="text-[14px] text-muted">Smart Shuffle</p>
            <h1 className="page-title mt-1">
              {state === "over" ? (newBest ? "New personal best!" : "Out of lives.") : "Puzzles picked for you."}
            </h1>
            <p className="mt-1 max-w-[44ch] text-[15px] leading-relaxed text-muted">
              Kibitz mixes the mistakes from your reviewed games with puzzles on the themes you get wrong most. You have three lives: each wrong move
              costs one.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[12.5px]">
              <span className="rounded-full bg-surface-2 px-3 py-1.5 text-muted">
                <span className="font-semibold text-text">{open}</span> of your mistakes waiting
              </span>
              {weak.length ? (
                weak.map((id) => (
                  <span key={id} className="rounded-full bg-[rgb(201_58_48/0.14)] px-3 py-1.5 font-semibold text-[var(--l-blunder)]">
                    Weak spot: {themeName(id)}
                  </span>
                ))
              ) : (
                <span className="rounded-full bg-surface-2 px-3 py-1.5 text-muted">No weak spots yet: solve a few puzzles and Kibitz will find them</span>
              )}
            </div>
            {error && (
              <p role="alert" className="mt-3 text-[13px] text-[var(--l-blunder)]">
                {error}
              </p>
            )}
            <button onClick={start} disabled={state === "loading"} className="btn btn-primary mt-7 h-13 px-7 py-3.5 text-[16px]">
              <Shuffle size={18} /> {state === "loading" ? "Picking your puzzles…" : state === "over" ? "Shuffle again" : "Start shuffling"}
            </button>
          </div>
          <div className="glass relative overflow-hidden rounded-xl p-8 text-center">
            <p className="relative text-[12px] font-medium text-muted">{state === "over" ? "Solved this run" : "Your best run"}</p>
            <motion.p
              key={state}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", bounce: 0.45, duration: 0.6 }}
              className="relative mt-2 font-mono text-[88px] font-semibold leading-none tabular-nums text-gold"
            >
              {state === "over" ? score : training.bestShuffle}
            </motion.p>
            <div className="relative mt-4 flex justify-center">
              <Lives left={state === "over" ? 0 : LIVES} />
            </div>
          </div>
        </div>
        {state === "over" && <SessionReview done={done} />}
      </div>
    );

  const puzzle = queue[idx];
  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-[minmax(0,1fr)_320px] md:gap-6">
      <section className="mx-auto w-full md:max-w-[max(360px,calc(100dvh-8rem))]">
        {puzzle ? (
          <PuzzleBoard key={puzzle.id} puzzle={puzzle} tilt={false} oneTry onFinish={finish} onPhase={() => {}} hint={false} reveal={0} />
        ) : (
          <div className="skeleton aspect-square w-full rounded-[18px]" />
        )}
      </section>
      <aside className="glass flex flex-col gap-4 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/puzzles" className="text-[13px] text-muted hover:text-text">
              Puzzles
            </Link>
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] leading-tight">Smart Shuffle</h1>
          </div>
          <div className="text-right">
            <motion.p key={score} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="font-mono text-[30px] font-semibold leading-none text-[var(--l-best)]">
              {score}
            </motion.p>
            <p className="text-[11px] uppercase tracking-[0.08em] text-faint">Solved</p>
          </div>
        </div>
        <Lives left={lives} />
        <p className="rounded-2xl bg-surface-2 p-3.5 text-[13px] leading-relaxed text-muted">
          {puzzle?.source === "mistake" ? (
            <>
              <span className="font-semibold text-text">From your game.</span> {puzzle.note} Find the better move.
            </>
          ) : puzzle ? (
            <>
              <span className="font-semibold text-text">{weak.includes(mainTheme(puzzle)) ? "Weak spot:" : "Practice:"}</span> {themeName(mainTheme(puzzle))}
              {puzzle.rating ? ` · rated ${puzzle.rating}` : ""}
            </>
          ) : (
            "Loading…"
          )}
        </p>
        <AnimatePresence>
          {missed && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl border border-[rgb(201_58_48/0.35)] bg-[rgb(201_58_48/0.1)] p-3.5"
            >
              <p className="flex items-center gap-2 text-[15px] font-semibold text-[var(--l-blunder)]">
                <Coach mood="worried" size={34} /> Not quite.
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed">
                The answer starts with <span className="font-mono font-semibold text-[var(--l-best)]">{answerSan(missed)}</span>.{" "}
                {missed.source === "lichess" && explain(missed)}
              </p>
              <button onClick={lives > 0 ? advance : end} className="btn btn-primary mt-3 h-11 w-full text-[14px]">
                {lives > 0 ? "Next puzzle" : "See how you did"} <ArrowRight size={16} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </aside>
    </div>
  );
}

/** Three hearts. A lost one flips away in 3D. */
function Lives({ left }: { left: number }) {
  return (
    <div className="flex gap-2" style={{ perspective: 400 }} aria-label={`${left} of ${LIVES} lives left`}>
      {Array.from({ length: LIVES }, (_, i) => (
        <motion.span
          key={i}
          animate={i < left ? { rotateY: 0, scale: 1, opacity: 1 } : { rotateY: 180, scale: 0.8, opacity: 0.25 }}
          transition={{ type: "spring", duration: 0.6, bounce: 0.3 }}
          className="grid h-10 w-10 place-items-center rounded-xl bg-surface-2"
        >
          <Heart size={22} className="text-[var(--l-blunder)]" />
        </motion.span>
      ))}
    </div>
  );
}

/** After a session: every puzzle, how long it took, and the answer to the ones you missed. */
function SessionReview({ done }: { done: Done[] }) {
  if (!done.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Look back at this session</h2>
      <p className="text-[13px] text-muted">Every puzzle you saw, with the answer to the ones you missed.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {done.map(({ puzzle, clean, ms }, i) => {
          const body = (
            <>
              <div className="relative">
                <MiniBoard fen={puzzleFen(puzzle)} flipped={(puzzle.fenBefore.split(" ")[1] === "w") === !!puzzle.setup} />
                <span
                  className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full text-white shadow"
                  style={{ background: clean ? "var(--l-best)" : "var(--l-blunder)" }}
                >
                  {clean ? <Check size={15} /> : <X size={15} />}
                </span>
              </div>
              <p className="mt-2 flex items-center justify-between text-[12.5px]">
                <span className="font-semibold">{puzzle.source === "mistake" ? "Your game" : themeName(mainTheme(puzzle))}</span>
                <span className="font-mono text-faint">{(ms / 1000).toFixed(1)}s</span>
              </p>
              {!clean && (
                <p className="text-[12px] text-muted">
                  Answer: <span className="font-mono font-semibold text-[var(--l-best)]">{answerSan(puzzle)}</span>
                </p>
              )}
            </>
          );
          return (
            <motion.div key={puzzle.id + i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.04 }}>
              {puzzle.url ? (
                <a href={puzzle.url} target="_blank" rel="noreferrer" className="block rounded-2xl bg-surface-2 p-2.5 transition-transform hover:-translate-y-0.5">
                  {body}
                </a>
              ) : (
                <div className="rounded-2xl bg-surface-2 p-2.5">{body}</div>
              )}
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="glass mx-auto mt-8 max-w-[520px] rounded-xl p-8 text-center">
      <div className="flex justify-center">
        <Coach mood="thinking" size={72} />
      </div>
      <h2 className="mt-4 text-[22px] font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="mx-auto mt-2 max-w-[40ch] text-[14.5px] leading-relaxed text-muted">{body}</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link href="/review" className="btn btn-primary h-11 px-5 text-[14px]">
          Review a game
        </Link>
        <Link href="/puzzles" className="btn btn-ghost h-11 px-5 text-[14px]">
          All puzzles
        </Link>
      </div>
    </div>
  );
}
