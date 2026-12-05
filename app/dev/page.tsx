"use client";

// Phase 1 test page: analyses a game and lists every move with its label.
// The real review screen comes in Phase 2.

import { useRef, useState } from "react";
import { buildReview, type Review } from "@/lib/analysis/review";
import { LABEL_NAMES, LABELS, type Color, type Phase } from "@/lib/analysis/types";
import { formatScore } from "@/lib/analysis/winPercent";
import { AnalysisCancelled, analyseGame, DEPTHS, StockfishEngine, type DepthName } from "@/lib/engine/engine";
import { parsePgn } from "@/lib/game/parse";
import { OPERA_GAME } from "@/lib/game/samples";
import { loadOpeningBook } from "@/lib/openings/book";

type Status =
  | { kind: "idle" }
  | { kind: "running"; done: number; total: number }
  | { kind: "error"; message: string }
  | { kind: "done"; seconds: number };

export default function DevPage() {
  const [pgn, setPgn] = useState(OPERA_GAME);
  const [depth, setDepth] = useState<DepthName>("fast");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [review, setReview] = useState<Review | null>(null);
  const engine = useRef<StockfishEngine | null>(null);
  const abort = useRef<AbortController | null>(null);

  async function run() {
    setReview(null);
    let game;
    try {
      game = parsePgn(pgn);
    } catch (e) {
      setStatus({ kind: "error", message: (e as Error).message });
      return;
    }
    engine.current ??= new StockfishEngine();
    abort.current = new AbortController();
    const started = performance.now();
    setStatus({ kind: "running", done: 0, total: game.moves.length + 1 });
    try {
      const [analyses, book] = await Promise.all([
        analyseGame(engine.current, game, {
          depth: DEPTHS[depth],
          signal: abort.current.signal,
          onProgress: (done, total) => setStatus({ kind: "running", done, total }),
        }),
        loadOpeningBook(),
      ]);
      setReview(buildReview(game, analyses, book));
      setStatus({ kind: "done", seconds: (performance.now() - started) / 1000 });
    } catch (e) {
      setStatus(
        e instanceof AnalysisCancelled
          ? { kind: "idle" }
          : { kind: "error", message: (e as Error).message },
      );
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 text-sm">
      <h1 className="text-2xl font-semibold tracking-tight">Kibitz · engine test page</h1>
      <p className="mt-1 text-neutral-500">
        Phase 1 check: Stockfish 19 analyses a game in your browser and every move gets a label.
      </p>

      <textarea
        value={pgn}
        onChange={(e) => setPgn(e.target.value)}
        rows={6}
        className="mt-6 w-full rounded-lg border border-neutral-300 bg-transparent p-3 font-mono text-xs dark:border-neutral-700"
        aria-label="PGN"
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <select
          value={depth}
          onChange={(e) => setDepth(e.target.value as DepthName)}
          className="rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700"
          aria-label="Depth"
        >
          {(Object.keys(DEPTHS) as DepthName[]).map((d) => (
            <option key={d} value={d}>
              {d[0].toUpperCase() + d.slice(1)} (depth {DEPTHS[d]})
            </option>
          ))}
        </select>
        {status.kind === "running" ? (
          <button
            onClick={() => abort.current?.abort()}
            className="rounded-lg border border-neutral-300 px-4 py-2 font-medium dark:border-neutral-700"
          >
            Cancel
          </button>
        ) : (
          <button onClick={run} className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white">
            Analyse game
          </button>
        )}
        <span aria-live="polite" className="text-neutral-500">
          {status.kind === "running" &&
            `Analysing position ${Math.min(status.done + 1, status.total)} of ${status.total}`}
          {status.kind === "done" && `Done in ${status.seconds.toFixed(1)}s`}
          {status.kind === "error" && <span className="text-red-500">{status.message}</span>}
        </span>
      </div>
      {status.kind === "running" && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
          <div
            className="h-full bg-emerald-600 transition-[width] duration-300"
            style={{ width: `${(status.done / status.total) * 100}%` }}
          />
        </div>
      )}

      {review && <ReviewTables review={review} />}
    </main>
  );
}

const pct = (n: number | null) => (n === null ? "—" : n.toFixed(1));

function ReviewTables({ review }: { review: Review }) {
  const colors: Color[] = ["w", "b"];
  return (
    <section className="mt-8 space-y-8">
      <p>
        <span className="text-neutral-500">Opening:</span>{" "}
        {review.opening ? `${review.opening.name} (${review.opening.eco})` : "—"}
      </p>

      <table className="w-full border-collapse text-left">
        <thead className="text-neutral-500">
          <tr>
            <th className="py-1 pr-4 font-normal" />
            {colors.map((c) => (
              <th key={c} className="py-1 pr-4 font-medium text-neutral-900 dark:text-neutral-100">
                {review.players[c].name}
                {review.players[c].elo && ` (${review.players[c].elo})`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <Row label="Accuracy" values={colors.map((c) => pct(review.players[c].accuracy))} />
          <Row
            label="Played like"
            values={colors.map((c) => String(review.players[c].estimatedRating ?? "—"))}
          />
          {(["opening", "middlegame", "endgame"] as Phase[]).map((p) => (
            <Row
              key={p}
              label={`${p[0].toUpperCase()}${p.slice(1)} accuracy`}
              values={colors.map((c) => pct(review.players[c].phaseAccuracy[p]))}
            />
          ))}
          {LABELS.map((l) => (
            <Row key={l} label={LABEL_NAMES[l]} values={colors.map((c) => String(review.players[c].counts[l]))} />
          ))}
        </tbody>
      </table>

      <table className="w-full border-collapse text-left">
        <thead className="text-neutral-500">
          <tr>
            {["#", "Move", "Label", "Accuracy", "Eval", "Best", "Coach"].map((h) => (
              <th key={h} className="py-1 pr-4 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {review.moves.map((m, i) => (
            <tr
              key={i}
              className={`border-t border-neutral-200 align-top dark:border-neutral-800 ${
                review.keyMoments.includes(i) ? "bg-amber-500/10" : ""
              }`}
            >
              <td className="py-1.5 pr-4 text-neutral-500">
                {Math.floor(m.ply / 2) + 1}
                {m.color === "w" ? "." : "…"}
              </td>
              <td className="py-1.5 pr-4 font-medium">{m.san}</td>
              <td className="py-1.5 pr-4">{LABEL_NAMES[m.label]}</td>
              <td className="py-1.5 pr-4 tabular-nums">{m.accuracy.toFixed(0)}</td>
              <td className="py-1.5 pr-4 tabular-nums">{m.evalAfter ? formatScore(m.evalAfter) : "—"}</td>
              <td className="py-1.5 pr-4">{m.bestSan ?? "—"}</td>
              <td className="py-1.5 text-neutral-600 dark:text-neutral-400">{m.explanation}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Row({ label, values }: { label: string; values: string[] }) {
  return (
    <tr className="border-t border-neutral-200 dark:border-neutral-800">
      <td className="py-1 pr-4 text-neutral-500">{label}</td>
      {values.map((v, i) => (
        <td key={i} className="py-1 pr-4 tabular-nums">
          {v}
        </td>
      ))}
    </tr>
  );
}
