"use client";

import {
  ArrowRight,
  Bot,
  Check,
  ClipboardList,
  Cpu,
  FileText,
  Gauge,
  Infinity as InfinityIcon,
  MessageSquareText,
  Puzzle,
  Search,
  ShieldCheck,
  Timer,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Wordmark } from "@/components/Logo";
import { BotAvatar } from "@/components/play/BotAvatar";
import { Coach } from "@/components/review/Coach";
import { DemoBoard } from "@/components/review/DemoBoard";
import { LabelBadge, labelColor } from "@/components/review/LabelBadge";
import { KnightGlyph, PawnIcon } from "@/components/shell/PawnIcon";
import { toneVar, type Tone } from "@/components/ui/FeatureIcon";
import { LABEL_NAMES, type Label } from "@/lib/analysis/types";
import { FaqRows, Promises } from "@/components/content/Article";
import { FAQ } from "@/lib/content/faq";
import { BOTS } from "@/lib/engine/bots";
import { PgnStart } from "./PgnStart";

const WRAP = "mx-auto w-full max-w-[1120px] px-5";

export function Landing() {
  // A sign-in link that fell back to the home page: finish signing in on Profile
  useEffect(() => {
    if (/access_token|error_description/.test(location.hash)) location.replace(`/profile${location.hash}`);
  }, []);

  return (
    <div className="relative">
      <LandingNav />
      <Hero />
      <ProductShot />
      <Sources />
      <Features />
      <Steps />
      <Compare />
      <Faq />
      <FinalCta />
      <SiteFooter />
    </div>
  );
}

/** Above the fold: one plain sentence, one line of detail, and the box to paste your game into. */
function Hero() {
  return (
    <section className={`${WRAP} pt-32 text-center md:pt-40`}>
      <p className="rise-in mx-auto inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-[13px] text-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--l-best)]" />
        Free, unlimited, no account
      </p>
      <h1 className="slide-in mx-auto mt-6 max-w-[16ch] font-serif text-[46px] font-medium leading-[1.04] sm:text-[62px] md:text-[76px]">
        Free chess game review<span className="text-muted">, every move explained.</span>
      </h1>
      <p className="rise-in mx-auto mt-5 max-w-[54ch] text-[17px] leading-relaxed text-muted" style={{ animationDelay: "100ms" }}>
        Paste a game or import it from Chess.com or Lichess. Stockfish 19 checks every move in your browser, and Kibby
        tells you what happened in plain English.
      </p>
      <div className="rise-in mx-auto mt-9 max-w-[640px] text-left" style={{ animationDelay: "160ms" }}>
        <PgnStart id="start" />
      </div>
    </section>
  );
}

const SHOWN: Label[] = ["brilliant", "great", "best", "inaccuracy", "mistake", "blunder"];

/** What a review looks like: the board on the left, the coach and the move verdicts on the right, in an app window. */
function ProductShot() {
  return (
    <section className={`${WRAP} mt-20 md:mt-28`} aria-label="What a review looks like">
      <div className="glass overflow-hidden rounded-2xl">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 text-[13px] text-faint">Game review · Morphy vs. the Duke, Paris 1858</span>
        </div>
        <div className="grid md:grid-cols-[minmax(0,1fr)_360px]">
          <div className="border-line p-5 md:border-r md:p-8">
            <div className="mx-auto max-w-[520px]">
              <DemoBoard bare />
            </div>
          </div>
          <div className="flex flex-col gap-6 border-t border-line p-5 md:border-t-0 md:p-6">
            <div className="flex items-start gap-3">
              <Coach mood="delighted" size={44} />
              <div className="panel bg-surface-2 px-3.5 py-3 text-[14px] leading-relaxed">
                <strong className="font-semibold">Qb8+ is brilliant.</strong> Morphy gives up his queen so the rook can
                deliver mate on d8. Black has nothing.
              </div>
            </div>
            <div>
              <p className="text-[13px] text-faint">Every move gets a verdict</p>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
                {SHOWN.map((l) => (
                  <li
                    key={l}
                    className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[14px] font-medium"
                    style={{ color: labelColor(l), background: `color-mix(in srgb, ${labelColor(l)} 12%, transparent)` }}
                  >
                    <LabelBadge label={l} size={20} />
                    {LABEL_NAMES[l]}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-auto grid gap-2.5 border-t border-line pt-5">
              <Stat value="Stockfish 19" label="Engine" icon={Gauge} tone="blue" />
              <Stat value="0" label="Daily limit" icon={InfinityIcon} tone="green" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ value, label, icon: Icon, tone }: { value: string; label: string; icon: typeof Gauge; tone: Tone }) {
  return (
    <div className="tinted flex items-center gap-3 rounded-xl border border-line p-3" style={toneVar(tone)}>
      <span className="icon-chip">
        <Icon size={17} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[16px] font-semibold tracking-tight">{value}</p>
        <p className="text-[12.5px] text-faint">{label}</p>
      </div>
    </div>
  );
}

/** Where games come from, in one quiet row. */
function Sources() {
  const items: [string, string, React.ComponentType<{ size?: number }>, Tone][] = [
    ["Chess.com", "/chess-com-game-review", PawnIcon, "green"],
    ["Lichess", "/lichess-game-analysis", KnightGlyph, "blue"],
    ["PGN text or file", "/free-chess-game-review", FileText, "orange"],
    ["Games vs. bots", "/play", Bot, "violet"],
  ];
  return (
    <section className={`${WRAP} mt-14`}>
      <p className="text-center text-[13px] text-faint">Review games from</p>
      <ul className="mt-4 flex flex-wrap justify-center gap-x-10 gap-y-3">
        {items.map(([name, href, Icon, tone]) => (
          <li key={name} style={toneVar(tone)}>
            <Link href={href} className="inline-flex min-h-10 items-center gap-2.5 text-[17px] font-medium text-muted transition-colors hover:text-text">
              <span className="icon-chip !h-8 !w-8 !rounded-lg">
                <Icon size={16} />
              </span>
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const FEATURES: [typeof Search, Tone, string, string, string?][] = [
  [Search, "blue", "Game review", "Accuracy, an estimated rating, every brilliant move and blunder, and the move where the game turned.", "/review"],
  [MessageSquareText, "green", "A coach that explains", "Kibby says what the threat was, what you missed and what to play instead. Out loud, if you like."],
  [Puzzle, "orange", "Puzzles from your mistakes", "Every blunder you review becomes a puzzle, so the same idea doesn't cost you twice.", "/puzzles"],
  [Timer, "gold", "Themes and Puzzle Dash", "Forks, pins, mates in two, a daily puzzle, or three minutes against the clock.", "/puzzles"],
  [Bot, "violet", `${BOTS.length} bots to play`, `From ${BOTS[0].rating} to ${BOTS.at(-1)!.rating}. Every game opens straight into a review.`, "/play"],
  [ShieldCheck, "teal", "No account needed", "The engine runs on your device. Your games stay here unless you sign in to sync them."],
];

/** Six features in a hairline grid: icon, title, one sentence. */
function Features() {
  return (
    <section id="features" className={`${WRAP} mt-32 md:mt-40`}>
      <SectionHead title="Everything is included." sub="No plans, no locked features, no daily cap." />
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(([Icon, tone, title, text, href]) => {
          const body = (
            <>
              <span className="icon-chip !h-11 !w-11 !rounded-xl">
                <Icon size={20} />
              </span>
              <h3 className="mt-5 text-[16px] font-semibold">{title}</h3>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{text}</p>
              {href && (
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--tone)]">
                  Open <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              )}
            </>
          );
          const cell = "tinted group panel p-6 md:p-7";
          return href ? (
            <Link key={title} href={href} className={`${cell} block transition-colors hover:border-line-strong`} style={toneVar(tone)}>
              {body}
            </Link>
          ) : (
            <div key={title} className={cell} style={toneVar(tone)}>
              {body}
            </div>
          );
        })}
      </div>
      <div className="mt-6 flex items-center gap-3">
        <div className="flex -space-x-2">
          {BOTS.filter((_, i) => i % 3 === 0).map((b) => (
            <BotAvatar key={b.id} bot={b} size={30} round className="ring-2 ring-bg" />
          ))}
        </div>
        <Link href="/play" className="inline-flex min-h-10 items-center gap-1.5 text-[14px] text-muted hover:text-text">
          Meet the bots <ArrowRight size={14} />
        </Link>
      </div>
    </section>
  );
}

const STEPS: [typeof ClipboardList, string, string][] = [
  [ClipboardList, "Add your game", "Paste a PGN, upload a file, or type your Chess.com or Lichess username."],
  [Cpu, "Stockfish checks every move", "It runs on your own device, so there's no queue and nothing to upload."],
  [MessageSquareText, "Read what happened", "Each mistake comes with the better move and why it was better."],
];

function Steps() {
  return (
    <section aria-labelledby="how" className={`${WRAP} mt-32 md:mt-40`}>
      <SectionHead id="how" title="How it works" sub="About a minute from pasted game to clear lessons." />
      <ol className="mt-10 grid gap-8 md:grid-cols-3">
        {STEPS.map(([Icon, title, text], i) => (
          <li key={title} className="border-t-2 pt-5" style={{ ...toneVar((["blue", "violet", "green"] as const)[i]), borderColor: "var(--tone)" }}>
            <div className="flex items-center justify-between">
              <span className="icon-chip">
                <Icon size={18} />
              </span>
              <span className="font-mono text-[12px] text-faint">0{i + 1}</span>
            </div>
            <h3 className="mt-4 text-[16px] font-semibold">{title}</h3>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const ROWS: [string, string, string][] = [
  ["Full game reviews", "Unlimited", "Often 1 a day free"],
  ["Engine strength", "Stockfish 19, up to depth 20", "Often limited on free plans"],
  ["Move explanations", "Every move", "Often paid"],
  ["Puzzles from your games", "Included", "Often paid"],
  ["Bots to play", `All ${BOTS.length}`, "Some often locked"],
  ["Price", "$0, forever", "Often a monthly fee"],
];

function Compare() {
  return (
    <section id="free" className={`${WRAP} mt-32 md:mt-40`}>
      <SectionHead
        title="Why it can be free"
        sub="Most review sites run the engine on their servers, and servers cost money, so reviews get rationed. Kibitz runs Stockfish on your device instead."
      />
      <div className="mt-10 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[560px] text-left text-[14px]">
          <thead>
            <tr className="border-b border-line text-[13px] text-faint">
              <th className="px-5 py-3.5 font-normal" />
              <th className="px-5 py-3.5 font-medium text-text">Kibitz</th>
              <th className="px-5 py-3.5 font-normal">Typical paid site</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([what, us, them]) => (
              <tr key={what} className="border-b border-line last:border-b-0">
                <td className="px-5 py-3.5 text-muted">{what}</td>
                <td className="px-5 py-3.5">
                  <span className="flex items-center gap-2 font-medium">
                    <Check size={15} className="shrink-0 text-[var(--l-best)]" /> {us}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-faint">
                  <span className="flex items-center gap-2">
                    <X size={14} className="shrink-0" /> {them}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className={`${WRAP} mt-32 grid gap-10 md:mt-40 md:grid-cols-[1fr_1.6fr]`}>
      <div className="md:sticky md:top-28 md:self-start">
        <SectionHead title="Questions" sub="The ones people ask most. Everything else is on the FAQ page." />
        <Link
          href="/faq"
          style={toneVar("blue")}
          className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-[var(--tone)] [background:color-mix(in_srgb,var(--tone)_15%,transparent)] hover:[background:color-mix(in_srgb,var(--tone)_24%,transparent)]"
        >
          All questions <ArrowRight size={15} />
        </Link>
      </div>
      <FaqRows faq={FAQ.slice(0, 7)} />
    </section>
  );
}

function FinalCta() {
  return (
    <section className={`${WRAP} mb-24 mt-32 md:mt-40`}>
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-14 text-center md:px-16 md:py-20">
        {/* Soft green and blue light from the corners, and a faint board pattern behind the words */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 80% at 0% 0%, color-mix(in srgb, var(--l-best) 22%, transparent), transparent 70%), radial-gradient(60% 80% at 100% 100%, color-mix(in srgb, var(--l-great) 22%, transparent), transparent 70%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:conic-gradient(var(--text)_25%,transparent_0_50%,var(--text)_0_75%,transparent_0)] [background-size:56px_56px] [mask-image:radial-gradient(70%_70%_at_50%_50%,#000,transparent)]"
        />
        <div className="relative mx-auto mb-6 flex w-fit items-center gap-3">
          <Coach mood="delighted" size={52} />
          <span className="rounded-2xl rounded-bl-sm border border-line bg-surface-2 px-3.5 py-2 text-left text-[14px]">
            Send me your last game!
          </span>
        </div>
        <h2 className="relative mx-auto max-w-[20ch] text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] md:text-[48px]">
          Find the move where your last game turned.
        </h2>
        <p className="relative mx-auto mt-4 max-w-[44ch] text-[16px] text-muted">It takes about a minute, and it&apos;s free every time.</p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/review" className="btn btn-primary h-11 px-5 text-[15px]">
            Review a game <ArrowRight size={16} />
          </Link>
          <Link href="/puzzles" className="btn btn-ghost h-11 px-5 text-[15px]">
            <Puzzle size={16} className="text-[var(--l-great)]" /> Try a puzzle
          </Link>
        </div>
        <Promises className="relative mt-8" />
      </div>
    </section>
  );
}

function SectionHead({ title, sub, id }: { title: string; sub?: string; id?: string }) {
  return (
    <div className="max-w-[560px]">
      <h2 id={id} className="font-serif text-[34px] font-medium leading-[1.1] md:text-[42px]">
        {title}
      </h2>
      {sub && <p className="mt-3 text-[16px] leading-relaxed text-muted">{sub}</p>}
    </div>
  );
}

const NAV_LINKS = [
  ["Review", "/review"],
  ["Play", "/play"],
  ["Puzzles", "/puzzles"],
  ["Learn", "/learn"],
  ["Blog", "/blog"],
  ["FAQ", "/faq"],
] as const;

/** The public pages' header: logo, plain text links, and one button. */
export function LandingNav() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-line bg-[color-mix(in_srgb,var(--bg)_85%,transparent)] backdrop-blur-md">
      <nav className={`${WRAP} flex h-16 items-center justify-between gap-6`}>
        <Link href="/" aria-label="Kibitz home page" className="rounded-lg">
          <Wordmark />
        </Link>
        <div className="hidden items-center gap-1 text-[14px] text-muted md:flex">
          {NAV_LINKS.map(([label, href]) => (
            <Link key={href} href={href} className="rounded-md px-3 py-2 transition-colors hover:text-text">
              {label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Link href="/home" className="hidden h-9 items-center rounded-lg px-3 text-[14px] text-muted transition-colors hover:text-text sm:inline-flex">
            Open app
          </Link>
          <Link href="/review" className="btn btn-primary h-9 px-4 text-[14px]">
            Review a game
          </Link>
        </div>
      </nav>
    </header>
  );
}

const FOOTER_LINKS: [string, Tone, typeof Search, [string, string][]][] = [
  ["Game review", "green", Search, [
    ["Free chess game review", "/free-chess-game-review"],
    ["Chess.com game review", "/chess-com-game-review"],
    ["Lichess game analysis", "/lichess-game-analysis"],
    ["Unlimited chess analysis", "/unlimited-chess-analysis"],
  ]],
  ["Tools", "blue", Gauge, [
    ["Chess blunder checker", "/chess-blunder-checker"],
    ["Chess mistake analyzer", "/chess-mistake-analyzer"],
    ["Chess accuracy calculator", "/chess-accuracy-calculator"],
    ["Rating converter", "/learn/ratings"],
  ]],
  ["Kibitz", "violet", MessageSquareText, [
    ["Blog", "/blog"],
    ["FAQ", "/faq"],
    ["Privacy", "/privacy"],
    ["Puzzles", "/puzzles"],
  ]],
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className={`${WRAP} grid gap-10 py-14 md:grid-cols-[1.2fr_2fr]`}>
        <div className="max-w-[40ch] space-y-4 text-[13.5px] text-muted">
          <Wordmark />
          <p className="leading-relaxed">
            Free chess game review with Stockfish 19 and a coach who explains every move in plain English. Open source under
            GPL-3.0.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/review" className="btn btn-primary h-10 px-4 text-[14px]">
              Review a game <ArrowRight size={15} />
            </Link>
            <Link href="/play" className="btn btn-ghost h-10 px-4 text-[14px]">
              <Bot size={15} className="text-[var(--l-great)]" /> Play a bot
            </Link>
          </div>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 text-[14px] sm:grid-cols-3">
          {FOOTER_LINKS.map(([group, tone, Icon, links]) => (
            <div key={group} style={toneVar(tone)}>
              <p className="flex items-center gap-2 text-[13px] font-semibold text-text">
                <span className="icon-chip !h-7 !w-7 !rounded-lg" aria-hidden>
                  <Icon size={14} />
                </span>
                {group}
              </p>
              <ul className="mt-2">
                {links.map(([label, href]) => (
                  <li key={href}>
                    {/* Tall enough to tap comfortably on a phone */}
                    <Link href={href} className="inline-flex min-h-10 items-center text-muted transition-colors hover:text-[var(--tone)]">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <p className={`${WRAP} border-t border-line py-6 text-[12.5px] leading-relaxed text-faint`}>
        <span className="mr-1.5 inline-flex items-center gap-1 font-medium text-muted">
          <ShieldCheck size={13} className="text-[var(--l-best)]" /> Credits.
        </span>
        Engine: Stockfish 19 (GPL-3.0). Rules: chess.js. Pieces: Colin M.L. Burnett (CC BY-SA 3.0). Puzzles and game import:
        the Lichess API (puzzles are public domain). Game import: the Chess.com Published-Data API. Full list in CREDITS.md.
      </p>
    </footer>
  );
}
