import {
  ArrowRight,
  Calculator,
  ChevronDown,
  Cpu,
  Download,
  FileText,
  Gift,
  HeartHandshake,
  CircleHelp,
  MessageCircle,
  Puzzle,
  ShieldCheck,
  Smartphone,
  Target,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { toneVar, type Tone } from "@/components/ui/FeatureIcon";
import type { SeoPage } from "@/lib/content/seo";

// An icon and colour per question, matched on a word in it; anything else gets a plain question mark
const QUESTION_LOOK: [RegExp, LucideIcon, Tone][] = [
  [/why is it free/i, HeartHandshake, "red"],
  [/free/i, Gift, "green"],
  [/account/i, UserRound, "blue"],
  [/pgn/i, FileText, "violet"],
  [/import/i, Download, "teal"],
  [/accuracy calculated/i, Calculator, "gold"],
  [/accurate/i, Target, "orange"],
  [/private|privacy/i, ShieldCheck, "green"],
  [/kibby|talk|voice/i, MessageCircle, "violet"],
  [/puzzle/i, Puzzle, "orange"],
  [/phone|mobile/i, Smartphone, "blue"],
];
const lookFor = (q: string): [LucideIcon, Tone] => {
  const hit = QUESTION_LOOK.find(([re]) => re.test(q));
  return hit ? [hit[1], hit[2]] : [CircleHelp, "blue"];
};

/** Open/close question cards, each with its own coloured icon. Shared by the home page and the FAQ page. */
export function FaqRows({ faq }: { faq: [string, string][] }) {
  return (
    <div className="space-y-2.5">
      {faq.map(([q, a]) => {
        const [Icon, tone] = lookFor(q);
        return (
          <details
            key={q}
            style={toneVar(tone)}
            className="tint-open group rounded-2xl border border-line bg-surface/50 transition-colors open:border-[color-mix(in_srgb,var(--tone)_35%,transparent)] hover:border-line-strong [&_summary::-webkit-details-marker]:hidden"
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3.5 px-4 py-3.5 text-[15.5px] font-medium">
              <span className="icon-chip shrink-0" aria-hidden>
                <Icon size={17} />
              </span>
              <span className="flex-1">{q}</span>
              <ChevronDown size={17} className="shrink-0 text-faint transition-transform duration-200 group-open:rotate-180 group-open:text-[var(--tone)]" />
            </summary>
            <p className="pb-5 pl-[4.25rem] pr-6 text-[15px] leading-relaxed text-muted">{a}</p>
          </details>
        );
      })}
    </div>
  );
}

/** Questions and answers under a heading, for reading pages. */
export function FaqList({ faq, title = "Questions" }: { faq: [string, string][]; title?: string }) {
  return (
    <section className="mt-14">
      <h2 className="mb-5 flex items-center gap-3 text-[24px] font-semibold tracking-[-0.02em]" style={toneVar("blue")}>
        <span className="icon-chip" aria-hidden>
          <CircleHelp size={18} />
        </span>
        {title}
      </h2>
      <FaqRows faq={faq} />
    </section>
  );
}

const PROMISES: [LucideIcon, string, Tone][] = [
  [Gift, "Free, no daily limit", "green"],
  [UserRound, "No account", "blue"],
  [Cpu, "Stockfish 19", "violet"],
];

/** Three small coloured promises, used under the closing calls to action. */
export function Promises({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap justify-center gap-2 ${className}`}>
      {PROMISES.map(([Icon, label, tone]) => (
        <li
          key={label}
          style={toneVar(tone)}
          className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[var(--tone)] [background:color-mix(in_srgb,var(--tone)_14%,transparent)]"
        >
          <Icon size={14} /> {label}
        </li>
      ))}
    </ul>
  );
}

/** The closing nudge on every reading page: back to the PGN box on the home page. */
export function ReviewCta() {
  return (
    <div className="tinted mt-14 overflow-hidden rounded-[26px] border border-line px-6 py-10 text-center" style={toneVar("green")}>
      <span className="icon-chip mx-auto !h-12 !w-12 !rounded-2xl" aria-hidden>
        <Target size={22} />
      </span>
      <p className="mt-4 font-serif text-[28px] font-medium tracking-tight">Review your own game now</p>
      <p className="mx-auto mt-2 max-w-[44ch] text-[15px] text-muted">Paste a PGN or import from Chess.com or Lichess, and see every move explained.</p>
      <Link href="/#start" className="btn btn-primary mt-6 inline-flex h-12 px-6 text-[15px]">
        Review my game <ArrowRight size={16} />
      </Link>
      <Promises className="mt-6" />
    </div>
  );
}

/** An article body: each section's heading, then its paragraphs, numbered steps and bullets. */
export function Sections({ sections }: { sections: SeoPage["sections"] }) {
  return (
    <div className={PROSE}>
      {sections.map((s) => (
        <section key={s.h2}>
          <h2>{s.h2}</h2>
          {s.paragraphs?.map((p) => <p key={p}>{p}</p>)}
          {s.steps && (
            <ol>
              {s.steps.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          )}
          {s.bullets && (
            <ul>
              {s.bullets.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

/** Body text styles for headings, paragraphs and lists inside an article. */
export const PROSE =
  "text-[16.5px] leading-[1.75] text-muted [&_h2]:mt-12 [&_h2]:font-serif [&_h2]:text-[30px] [&_h2]:font-medium [&_h2]:leading-tight [&_h2]:tracking-tight [&_h2]:text-text [&_p]:mt-4 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_strong]:text-text";
