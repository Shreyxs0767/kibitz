"use client";

import { ArrowRight, Lightbulb, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import Link from "next/link";
import { coachLesson, practiceTheme } from "@/lib/analysis/explain";
import { THEMES } from "@/lib/puzzles/lichess";
import type { ReviewMove } from "@/lib/analysis/review";
import { LABEL_NAMES } from "@/lib/analysis/types";
import { formatScore } from "@/lib/analysis/winPercent";
import { LabelBadge, labelColor } from "./LabelBadge";
import { setVoiceOn, useVoice } from "@/lib/speech";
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
}: {
  move: ReviewMove | null;
  summary: string;
  compact?: boolean;
  children?: React.ReactNode;
}) {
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
        {move ? <MoveComment move={move} compact={compact} /> : <Overview summary={summary} compact={compact} />}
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

/** "14…Nf6 15.Bxf6 gxf6" — a line with move numbers, starting at `ply`. */
function numbered(sans: string[], ply: number) {
  return sans
    .map((san, k) => {
      const p = ply + k;
      if (p % 2 === 0) return `${p / 2 + 1}.${san}`;
      return k === 0 ? `${Math.floor(p / 2) + 1}…${san}` : san;
    })
    .join(" ");
}

/** For a bad move: what it cost, how the opponent punishes it, the better line, and puzzles to practise the skill. */
function WhyBox({ move, compact }: { move: ReviewMove; compact: boolean }) {
  const theme = THEMES.find((t) => t.id === practiceTheme(move));
  const rows: [string, string][] = [
    ["Your winning chances", `${Math.round(move.winBest)}% → ${Math.round(move.winPlayed)}%`],
  ];
  if (move.replyLine?.length) rows.push([move.label === "miss" ? "What happened instead" : "How it's punished", numbered([move.san, ...move.replyLine], move.ply)]);
  if (move.bestLine?.length) rows.push(["Better was", numbered(move.bestLine, move.ply)]);
  return (
    <div className={`mt-3 rounded-xl bg-surface-2/70 p-3 ${compact ? "text-[12.5px]" : "text-[13px]"}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Why it&rsquo;s {move.label === "inaccuracy" ? "an" : "a"} {LABEL_NAMES[move.label].toLowerCase()}</p>
      <dl className="mt-2 space-y-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[12px] text-muted">{k}</dt>
            <dd className="font-mono text-text">{v}</dd>
          </div>
        ))}
      </dl>
      {theme && (
        <Link href={`/puzzles/${theme.id}`} className="mt-2.5 inline-flex items-center gap-1.5 font-semibold text-gold hover:underline">
          Practise this: {theme.name} puzzles <ArrowRight size={13} weight="bold" />
        </Link>
      )}
    </div>
  );
}

function MoveComment({ move, compact }: { move: ReviewMove; compact: boolean }) {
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
        {rest && !/checkmate/.test(headline) ? rest : move.explanation}
      </p>
      {move.bestLine && <WhyBox move={move} compact={compact} />}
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
