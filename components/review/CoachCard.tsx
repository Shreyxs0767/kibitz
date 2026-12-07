"use client";

import { ArrowCounterClockwise, ArrowRight, Lightbulb, Play, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import Link from "next/link";
import { bestMoveIdea, coachLesson, practiceTheme } from "@/lib/analysis/explain";
import { THEMES } from "@/lib/puzzles/lichess";
import type { ReviewMove } from "@/lib/analysis/review";
import { LABEL_NAMES } from "@/lib/analysis/types";
import { formatScore } from "@/lib/analysis/winPercent";
import { LabelBadge, labelColor } from "./LabelBadge";
import { reaction, setVoiceOn, useVoice } from "@/lib/speech";
import { moodFor, Coach } from "./Coach";

/** Splits "Nf6 is a blunder. It allows mate in 1." into a headline and the rest. */
function splitExplanation(text: string): [string, string] {
  const m = /^(.+?[.!])\s+(.*)$/.exec(text);
  if (!m) return [text.replace(/\.$/, ""), ""];
  return [m[1].replace(/\.$/, ""), m[2]];
}

const moveNumber = (m: ReviewMove) => `${Math.floor(m.ply / 2) + 1}${m.color === "w" ? "." : "…"}`;

/**
 * Coach Kibby's speech bubble. Tinted with the move's label colour, so you can
 * read how good a move was at a glance. Kibby talks while the voice is on.
 */
export function CoachCard({
  move,
  summary,
  compact = false,
  children,
  line,
  onLine,
}: {
  move: ReviewMove | null;
  summary: string;
  compact?: boolean;
  children?: React.ReactNode;
} & LineProps) {
  const tint = move ? labelColor(move.label) : "var(--accent)";
  const voice = useVoice();
  return (
    <div className="flex items-start gap-2.5">
      <div className="flex flex-col items-center gap-1.5 pt-1">
        <Coach mood={moodFor(move?.label ?? null)} size={compact ? 44 : 58} talking={voice.talking} />
        {voice.supported && (
          <button
            type="button"
            onClick={() => setVoiceOn(!voice.on)}
            aria-label={voice.on ? "Mute Kibby's voice" : "Let Kibby speak"}
            title={voice.on ? "Mute voice" : "Turn voice on"}
            className="pressable grid h-7 w-7 place-items-center rounded-full bg-surface-2 text-muted hover:text-text"
          >
            {voice.on ? <SpeakerHigh size={14} weight="fill" /> : <SpeakerSlash size={14} weight="fill" />}
          </button>
        )}
        {voice.on && voice.loading !== null && (
          <span className="w-[58px] text-center text-[10.5px] leading-tight text-faint" aria-live="polite">
            Voice {voice.loading}%
          </span>
        )}
      </div>
      <div
        className="relative min-w-0 flex-1 rounded-[20px] px-4 py-3.5 shadow-[inset_0_1px_0_var(--highlight),0_16px_32px_-20px_rgb(0_0_0/0.8)]"
        style={{
          background: `radial-gradient(90% 70% at 100% 0%, color-mix(in srgb, ${tint} 16%, transparent), transparent), color-mix(in srgb, ${tint} 9%, var(--surface-2))`,
          border: `1px solid color-mix(in srgb, ${tint} 28%, transparent)`,
          transition: "background-color 200ms ease, border-color 200ms ease",
        }}
      >
        {/* bubble tail */}
        <span
          aria-hidden
          className="absolute -left-[6px] top-5 h-3 w-3 rotate-45"
          style={{
            background: `color-mix(in srgb, ${tint} 9%, var(--surface-2))`,
            borderLeft: `1px solid color-mix(in srgb, ${tint} 28%, transparent)`,
            borderBottom: `1px solid color-mix(in srgb, ${tint} 28%, transparent)`,
          }}
        />
        {move ? <MoveComment move={move} compact={compact} line={line} onLine={onLine} /> : <Overview summary={summary} compact={compact} />}
        {children}
      </div>
    </div>
  );
}

function Overview({ summary, compact }: { summary: string; compact: boolean }) {
  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-accent">Game review</p>
      <p className={`mt-1 leading-relaxed text-text ${compact ? "text-[14px]" : "text-[15px]"}`}>{summary}</p>
    </div>
  );
}

/** Which engine line is being played out on the board, and how far. */
export type LineKind = "reply" | "best";
export interface LineState {
  kind: LineKind;
  step: number;
}
interface LineProps {
  line?: LineState | null;
  onLine?: (kind: LineKind, step: number) => void;
}

/** "14…Nf6" for the first move of a line, then "15.Bxf6", "gxf6". */
function moveToken(san: string, p: number, first: boolean) {
  if (p % 2 === 0) return `${p / 2 + 1}.${san}`;
  return first ? `${Math.floor(p / 2) + 1}…${san}` : san;
}

/**
 * For a bad move, shown rather than told: a bar of the winning chances you lost,
 * how the opponent punishes it and the better line as moves you can play out on
 * the board, and puzzles to practise the skill.
 */
function WhyBox({ move, compact, line, onLine }: { move: ReviewMove; compact: boolean } & LineProps) {
  const theme = THEMES.find((t) => t.id === practiceTheme(move));
  const color = labelColor(move.label);
  const lines: [LineKind, string, string[], string][] = [];
  if (move.replyLine?.length)
    lines.push(["reply", move.label === "miss" ? "What happened instead" : "How it's punished", [move.san, ...move.replyLine], "var(--l-blunder)"]);
  if (move.bestLine?.length) lines.push(["best", "Better was", move.bestLine, "var(--l-best)"]);
  const before = Math.round(move.winBest);
  const after = Math.round(move.winPlayed);
  const idea = move.bestUci ? bestMoveIdea(move.fenBefore, move.bestUci, move.bestLine) : null;
  return (
    <div className={`mt-3 rounded-xl bg-surface-2/70 p-3 ${compact ? "text-[12.5px]" : "text-[13px]"}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Why it&rsquo;s {move.label === "inaccuracy" ? "an" : "a"} {LABEL_NAMES[move.label].toLowerCase()}</p>
      {move.bestSan && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-surface-3/60 px-2.5 py-2">
            <p className="text-[11px] text-faint">You played</p>
            <p className="font-mono text-[15px] font-semibold" style={{ color }}>{move.san}</p>
          </div>
          <div className="rounded-lg bg-surface-3/60 px-2.5 py-2">
            <p className="text-[11px] text-faint">Best was</p>
            <p className="font-mono text-[15px] font-semibold text-[var(--l-best)]">{move.bestSan}</p>
          </div>
        </div>
      )}
      {idea && (
        <p className="mt-2.5 leading-relaxed text-text/90">
          <span className="font-semibold text-gold">The idea you missed: </span>
          {idea}
        </p>
      )}
      <div className="mt-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12px] text-muted">Your winning chances</span>
          <span className="font-mono font-semibold text-text">
            {before}% <span className="text-faint">→</span> <span style={{ color }}>{after}%</span>
          </span>
        </div>
        <div className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3" role="img" aria-label={`Winning chances fell from ${before}% to ${after}%`}>
          <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${before}%`, background: `color-mix(in srgb, ${color} 45%, transparent)` }} />
          <div className="absolute inset-y-0 left-0 rounded-full bg-text/85" style={{ width: `${after}%` }} />
        </div>
      </div>
      {lines.map(([kind, title, sans, tone]) => {
        const playing = line?.kind === kind;
        return (
          <div key={kind} className="mt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[12px] text-muted">
                <span className="h-2 w-2 rounded-full" style={{ background: tone }} />
                {title}
              </span>
              {onLine && (
                <button
                  type="button"
                  onClick={() => onLine(kind, playing ? -1 : 0)}
                  className="pressable inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
                  style={{ color: tone, background: `color-mix(in srgb, ${tone} 14%, transparent)` }}
                >
                  {playing ? <ArrowCounterClockwise size={11} weight="bold" /> : <Play size={11} weight="fill" />} {playing ? "Back to game" : "Show on board"}
                </button>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1 font-mono">
              {sans.map((san, k) => {
                const on = playing && line.step === k + 1;
                return (
                  <button
                    key={k}
                    type="button"
                    disabled={!onLine}
                    onClick={() => onLine?.(kind, k + 1)}
                    aria-current={on || undefined}
                    className={`rounded-md px-1.5 py-0.5 text-[12.5px] transition-colors duration-150 ${on ? "font-semibold text-[#12160f]" : "text-text enabled:hover:bg-surface-3"}`}
                    style={on ? { background: tone } : undefined}
                  >
                    {moveToken(san, move.ply + k, k === 0)}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      {theme && (
        <Link href={`/puzzles/${theme.id}`} className="mt-3 inline-flex items-center gap-1.5 font-semibold text-gold hover:underline">
          Practise this: {theme.name} puzzles <ArrowRight size={13} weight="bold" />
        </Link>
      )}
    </div>
  );
}

function MoveComment({ move, compact, line, onLine }: { move: ReviewMove; compact: boolean } & LineProps) {
  const [headline, rest] = splitExplanation(move.explanation);
  const color = labelColor(move.label);
  const lesson = coachLesson(move);
  return (
    // key replays a quick fade when the move changes
    <div key={move.ply} className="animate-[coach-in_160ms_var(--ease-out)]">
      <div className="flex items-center gap-2.5">
        <LabelBadge label={move.label} size={compact ? 26 : 30} />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase leading-none tracking-[0.08em]" style={{ color }}>
            {LABEL_NAMES[move.label]}
          </p>
          <p className={`mt-1 truncate font-serif font-medium leading-tight ${compact ? "text-[19px]" : "text-[22px]"}`}>
            <span className="font-mono text-[0.65em] font-medium text-faint">{moveNumber(move)}</span>
            {move.san}
          </p>
        </div>
        {move.evalAfter && (
          <span
            className="rounded-xl px-2 py-1 font-mono text-[12px] font-semibold tabular-nums shadow-[0_4px_10px_-4px_rgb(0_0_0/0.5)]"
            style={
              (move.evalAfter.type === "mate" ? move.evalAfter.value > 0 : move.evalAfter.value >= 0)
                ? { background: "var(--eval-white)", color: "#22262c" }
                : { background: "var(--eval-black)", color: "#eef0f2" }
            }
            title="Evaluation after this move (+ is good for White)"
          >
            {formatScore(move.evalAfter)}
          </span>
        )}
      </div>
      <p className={`mt-2 leading-relaxed text-muted ${compact ? "text-[13.5px]" : "text-[14.5px]"}`}>
        {reaction(move.label, move.ply) && <span className="font-semibold text-text">{reaction(move.label, move.ply)} </span>}
        {rest && !/checkmate/.test(headline) ? rest : move.explanation}
      </p>
      {move.bestLine && <WhyBox move={move} compact={compact} line={line} onLine={onLine} />}
      {lesson && (
        <p className={`mt-3 flex gap-2.5 rounded-xl border-l-2 border-gold bg-[#f1cd76]/[0.07] py-2.5 pl-3 pr-3 leading-relaxed text-text/90 ${compact ? "text-[13px]" : "text-[13.5px]"}`}>
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#f1cd76]/[0.16]">
            <Lightbulb size={14} weight="fill" className="text-gold" />
          </span>
          <span>
            <span className="font-semibold text-gold">Lesson. </span>
            {lesson}
          </span>
        </p>
      )}
    </div>
  );
}
