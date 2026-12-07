"use client";

import { ArrowRight, CaretDown, ChalkboardTeacher, Check, ClipboardText, Cpu, Lightning, MagnifyingGlass, PuzzlePiece, Robot, ShieldCheck, X } from "@phosphor-icons/react";
import { motion, useInView, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/Logo";
import { DemoBoard } from "@/components/review/DemoBoard";
import { LabelBadge } from "@/components/review/LabelBadge";
import { Coach } from "@/components/review/Coach";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { LABEL_NAMES, type Label } from "@/lib/analysis/types";
import { BotAvatar } from "@/components/play/BotAvatar";
import { BOTS } from "@/lib/engine/bots";
import { FAQ } from "@/lib/content/faq";
import { PgnStart } from "./PgnStart";

const ChessScene = dynamic(() => import("./ChessScene"), {
  ssr: false,
  loading: () => <div className="absolute inset-0" />,
});

const ease = [0.23, 1, 0.32, 1] as const;

export function Landing() {
  const story = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: story, offset: ["start start", "end end"] });
  const reduce = !!useReducedMotion();
  // The 3D scene (three.js, ~270 KB) loads only once you scroll near it, so the PGN box appears faster
  const sceneNear = useInView(story, { once: true, margin: "300px 0px" });
  // A sign-in link that fell back to the home page: finish signing in on Profile
  useEffect(() => {
    if (/access_token|error_description/.test(location.hash)) location.replace(`/profile${location.hash}`);
  }, []);

  return (
    <div className="relative">
      <LandingNav />
      <Hero />
      <HowItWorks />

      {/* The 3D story: the board stays pinned while you scroll through four beats */}
      <section ref={story} className="relative h-[420vh]">
        <div className="sticky top-0 h-dvh overflow-hidden">
          <div className="absolute inset-0 md:left-[18%]">
            {sceneNear && <ChessScene progress={scrollYProgress} still={reduce} />}
          </div>
          {/* Scrims keep the text readable over the board */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,var(--bg)_8%,rgb(11_14_12/0.7)_38%,transparent_65%)] light:bg-[linear-gradient(90deg,var(--bg)_8%,rgb(242_237_228/0.7)_38%,transparent_65%)]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg to-transparent" />

          <Beat progress={scrollYProgress} range={[0, 0, 0.17, 0.23]}>
            <span className="inline-flex self-start items-center gap-2 rounded-full border border-[rgb(220_170_72/0.3)] bg-accent-soft px-3 py-1 text-[13px] font-semibold text-accent">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
              Free forever · Unlimited reviews
            </span>
            <h2 className="mt-6 font-serif text-[54px] font-medium leading-[0.98] tracking-[-0.02em] md:text-[92px]">
              Every move,
              <br />
              <em className="text-accent">explained.</em>
            </h2>
            <p className="mt-6 max-w-[46ch] text-[17px] leading-relaxed text-muted">
              Bring a game from Chess.com or Lichess. Stockfish 19 grades every move right on your device, and Kibby the
              coach tells you what really happened. No sign-up, no daily cap.
            </p>
            <div className="mt-9 flex flex-wrap gap-4">
              <Link href="/review" className="btn btn-gold h-[52px] px-7 text-[16px]">
                Review a game <ArrowRight size={18} weight="bold" />
              </Link>
            </div>
            <p className="mt-14 flex items-center gap-2 text-[13px] text-faint">
              <span className="relative block h-8 w-5 rounded-full border border-line-strong">
                <span className="absolute left-1/2 top-1.5 h-1.5 w-1 -translate-x-1/2 animate-bounce rounded-full bg-muted" />
              </span>
              Scroll to watch the opening
            </p>
          </Beat>

          <Beat progress={scrollYProgress} range={[0.23, 0.29, 0.44, 0.5]}>
            <Eyebrow>Move by move</Eyebrow>
            <h2 className="mt-4 font-serif text-[44px] font-medium leading-[1.02] tracking-tight md:text-[64px]">
              Every move gets
              <br />a verdict.
            </h2>
            <div className="mt-8 grid max-w-[460px] grid-cols-2 gap-2.5">
              {(["brilliant", "great", "best", "excellent", "inaccuracy", "mistake", "miss", "blunder"] as Label[]).map(
                (l, i) => (
                  <motion.div
                    key={l}
                    initial={{ opacity: 0, x: -12 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.5, ease }}
                    className="glass flex items-center gap-3 rounded-2xl px-3 py-2.5"
                  >
                    <LabelBadge label={l} size={26} />
                    <span className="text-[15px] font-semibold">{LABEL_NAMES[l]}</span>
                  </motion.div>
                ),
              )}
            </div>
          </Beat>

          <Beat progress={scrollYProgress} range={[0.5, 0.56, 0.7, 0.76]}>
            <Eyebrow>On your device</Eyebrow>
            <h2 className="mt-4 font-serif text-[44px] font-medium leading-[1.02] tracking-tight md:text-[64px]">
              A grandmaster engine.
              <br />
              No queue.
            </h2>
            <div className="mt-9 grid max-w-[520px] grid-cols-3 gap-3">
              {[
                ["19", "Stockfish version"],
                ["20", "plies deep, at most"],
                ["0", "reviews per day limit"],
              ].map(([n, t]) => (
                <div key={t} className="glass rounded-2xl p-4">
                  <div className="font-serif text-[40px] font-medium leading-none text-accent">{n}</div>
                  <div className="mt-2 text-[13px] leading-snug text-muted">{t}</div>
                </div>
              ))}
            </div>
          </Beat>

          <Beat progress={scrollYProgress} range={[0.76, 0.82, 1, 1]}>
            <Eyebrow>Your coach</Eyebrow>
            <h2 className="mt-4 font-serif text-[44px] font-medium leading-[1.02] tracking-tight md:text-[64px]">
              Then Kibby tells
              <br />
              you <em className="text-accent">why.</em>
            </h2>
            <div className="glass mt-8 flex max-w-[480px] items-start gap-4 rounded-3xl p-5">
              <Coach mood="delighted" size={58} />
              <p className="text-[15px] leading-relaxed">
                <strong className="font-semibold text-[var(--l-best)]">O-O is best.</strong> Your king is safe and the
                rook joins the game. Now Black has to decide what to do about the pressure on f7.
              </p>
            </div>
            <Link href="/review" className="btn btn-primary mt-8 h-[52px] px-7 text-[16px]">
              Try it on your game <ArrowRight size={18} weight="bold" />
            </Link>
          </Beat>
        </div>
      </section>

      <Imports />
      <Features />
      <Compare />
      <Faq />
      <FinalCta />
      <SiteFooter />
    </div>
  );
}

/** Above the fold: what Kibitz is, and the box to paste your game into. */
function Hero() {
  return (
    <section className="relative mx-auto grid min-h-dvh max-w-[1180px] items-center gap-12 px-5 pb-20 pt-24 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="min-w-0">
        <span className="rise-in inline-flex items-center gap-2 rounded-full border border-[rgb(220_170_72/0.3)] bg-accent-soft px-3 py-1 text-[13px] font-semibold text-accent">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          Free forever · Your personal chess analyst
        </span>
        <h1 className="slide-in mt-4 font-serif text-[38px] font-medium leading-[1.04] tracking-[-0.02em] sm:text-[48px] lg:text-[52px]">
          Free Chess Game Analysis. <em className="text-accent">Understand Every Move.</em>
        </h1>
        <p className="rise-in mt-4 max-w-[52ch] text-[16px] leading-relaxed text-muted" style={{ animationDelay: "120ms" }}>
          Unlimited chess game reviews with Stockfish 19, right in your browser. Find your blunders, see the better move, and
          let Kibby explain exactly what happened.
        </p>
        <div className="rise-in mt-6" style={{ animationDelay: "180ms" }}>
          <PgnStart id="start" />
        </div>
      </div>
      <div className="rise-in relative mx-auto hidden w-full max-w-[460px] lg:block" style={{ animationDelay: "240ms" }}>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[10%] -z-10 h-[80%] rounded-full bg-[radial-gradient(closest-side,rgb(241_205_118/0.16),transparent)] blur-2xl" />
        <DemoBoard />
        <div className="glass mt-14 flex items-start gap-3 rounded-3xl p-4">
          <Coach mood="delighted" size={48} />
          <p className="text-[14px] leading-relaxed">
            <strong className="font-semibold">Hi, I&apos;m Kibby.</strong> Stockfish finds the mistakes. I help you understand
            them, one move at a time.
          </p>
        </div>
      </div>
    </section>
  );
}

const STEPS: [typeof ClipboardText, string, string][] = [
  [ClipboardText, "Add your game", "Paste a PGN, upload a .pgn file, or import a game from Chess.com or Lichess by username."],
  [Cpu, "Stockfish checks every move", "Stockfish 19 runs on your own device, so there's no queue, no upload and no daily limit."],
  [ChalkboardTeacher, "Kibby explains what happened", "Every mistake comes with what went wrong, the better move, and puzzles to practise the idea."],
];

function HowItWorks() {
  return (
    <section aria-labelledby="how" className="mx-auto max-w-[1180px] px-5 pb-24">
      <Eyebrow>How it works</Eyebrow>
      <h2 id="how" className="mt-3 font-serif text-[34px] font-medium leading-tight tracking-tight md:text-[44px]">
        From pasted game to clear lessons in three steps
      </h2>
      <ol className="mt-8 grid gap-4 md:grid-cols-3">
        {STEPS.map(([Icon, title, text], i) => (
          <li key={title} className="glass rounded-3xl p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-surface-3 text-gold">
                <Icon size={22} weight="duotone" />
              </span>
              <span className="font-mono text-[13px] text-faint">Step {i + 1}</span>
            </div>
            <h3 className="mt-4 text-[18px] font-semibold">{title}</h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Imports() {
  const sites: [string, string, string, string][] = [
    ["Chess.com", "/chess-com-game-review", "Type your Chess.com username and your recent games appear, newest first. Pick one and the review starts. No PGN copying needed.", "Chess.com game review"],
    ["Lichess", "/lichess-game-analysis", "Paste a Lichess game link to open that game, or type a username to list their recent games. Rated, casual and correspondence all work.", "Lichess game analysis"],
  ];
  return (
    <section aria-labelledby="imports" className="mx-auto max-w-[1180px] px-5 py-24 md:py-32">
      <Eyebrow>Your games, wherever you play</Eyebrow>
      <h2 id="imports" className="mt-3 max-w-[22ch] font-serif text-[34px] font-medium leading-tight tracking-tight md:text-[48px]">
        Review Chess.com and Lichess games for free
      </h2>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {sites.map(([name, href, text, link]) => (
          <div key={name} className="glass rounded-3xl p-6">
            <h3 className="text-[20px] font-semibold">{name}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{text}</p>
            <Link href={href} className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-[14px] font-semibold text-accent hover:underline">
              {link} <ArrowRight size={14} weight="bold" />
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

/** One text panel of the story. It fades and drifts in and out over its scroll range. */
function Beat({
  progress,
  range,
  children,
}: {
  progress: MotionValue<number>;
  range: [number, number, number, number];
  children: React.ReactNode;
}) {
  // Computed by hand (not keyframe arrays) so the first beat starts visible and the last one stays
  const [a, b, c, d] = range;
  const amount = (p: number) => {
    if (p < b) return a === b ? 1 : Math.max(0, (p - a) / (b - a));
    if (p <= c) return 1;
    return c === d ? 1 : Math.max(0, 1 - (p - c) / (d - c));
  };
  const opacity = useTransform(progress, amount);
  const y = useTransform(progress, (p) => (1 - amount(p)) * (p < b ? 40 : -40));
  const filter = useTransform(progress, (p) => `blur(${(1 - amount(p)) * 8}px)`);
  const pointerEvents = useTransform(opacity, (o) => (o > 0.5 ? "auto" : "none"));
  return (
    <motion.div
      style={{ opacity, y, filter, pointerEvents }}
      className="absolute inset-y-0 left-0 flex w-full max-w-[720px] flex-col justify-center px-6 pt-16 md:px-16"
    >
      {children}
    </motion.div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-accent">{children}</p>;
}

const NAV_LINKS = [
  ["Review", "/review"],
  ["Play", "/play"],
  ["Puzzles", "/puzzles"],
  ["Learn", "/learn"],
  ["Blog", "/blog"],
  ["FAQ", "/faq"],
] as const;

export function LandingNav() {
  const [hover, setHover] = useState<string | null>(null);
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex justify-center px-4 pt-4">
      <nav className="glass relative flex w-full max-w-[1180px] items-center justify-between rounded-[22px] py-2 pl-4 pr-2">
        <span aria-hidden className="absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-[rgb(241_205_118/0.45)] to-transparent" />
        <Link href="/" aria-label="Kibitz home page" className="pressable rounded-lg">
          <Wordmark />
        </Link>
        {/* A soft pill follows the pointer between the links */}
        <div className="hidden items-center rounded-full bg-surface-2/60 p-1 text-[14px] text-muted shadow-[inset_0_1px_3px_rgb(0_0_0/0.25)] md:flex" onMouseLeave={() => setHover(null)}>
          {NAV_LINKS.map(([label, href]) => {
            return (
              <Link key={href} href={href} onMouseEnter={() => setHover(href)} className="relative rounded-full px-4 py-1.5 transition-colors duration-150 hover:text-text">
                {hover === href && (
                  <motion.span
                    layoutId="landing-nav-pill"
                    className="absolute inset-0 rounded-full bg-surface-3 shadow-[inset_0_1px_0_var(--highlight)]"
                    transition={{ type: "spring", duration: 0.3, bounce: 0.15 }}
                  />
                )}
                <span className="relative">{label}</span>
              </Link>
            );
          })}
        </div>
        <Link href="/review" className="btn btn-gold group h-10 px-4 text-[14px]">
          <MagnifyingGlass size={16} weight="bold" />
          Review a game
          <ArrowRight size={15} weight="bold" className="transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </nav>
    </header>
  );
}

const reveal = {
  initial: { opacity: 0, y: 28, filter: "blur(6px)" },
  whileInView: { opacity: 1, y: 0, filter: "blur(0px)" },
  viewport: { once: true, margin: "-80px" },
};

function Features() {
  return (
    <section id="features" className="relative mx-auto max-w-[1180px] px-5 py-28 md:py-36">
      <motion.div {...reveal} transition={{ duration: 0.7, ease }} className="max-w-[640px]">
        <Eyebrow>Everything included</Eyebrow>
        <h2 className="mt-4 font-serif text-[40px] font-medium leading-[1.04] tracking-tight md:text-[60px]">
          A whole chess gym.
          <br />
          <span className="text-muted">Not one paywall.</span>
        </h2>
      </motion.div>

      <div className="mt-14 grid gap-4 md:grid-cols-6">
        <Tile className="md:col-span-4 md:row-span-2" delay={0} href="/review">
          <div className="flex h-full flex-col gap-6 lg:flex-row">
            <div className="flex flex-1 flex-col">
              <FeatureIcon icon={MagnifyingGlass} tone="blue" size={50} />
              <h3 className="mt-5 font-serif text-[30px] font-medium leading-tight">Game Review</h3>
              <p className="mt-2 max-w-[34ch] text-[15px] leading-relaxed text-muted">
                Brilliant moves, blunders, missed wins, accuracy, an estimated game rating and the moment the game
                turned. As many games as you like.
              </p>
              <span className="mt-auto inline-flex items-center gap-2 pt-6 text-[15px] font-semibold text-accent">
                Review a game <ArrowRight size={16} weight="bold" />
              </span>
            </div>
            <div className="pointer-events-none mx-auto w-full max-w-[300px] shrink-0 pb-4 pl-4">
              <DemoBoard />
            </div>
          </div>
        </Tile>

        <Tile className="md:col-span-2" delay={0.08} href="/play">
          <FeatureIcon icon={Robot} tone="green" size={50} />
          <h3 className="mt-5 font-serif text-[24px] font-medium">Play {BOTS.length} bots</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">From {BOTS[0].rating}, who leaves pieces hanging, up to {BOTS.at(-1)!.rating}, who never does. Review any game in one click.</p>
          <div className="mt-5 flex -space-x-2">
            {BOTS.filter((_, i) => i % 2 === 0).map((b) => (
              <BotAvatar key={b.id} bot={b} size={38} round className="ring-2 ring-surface" />
            ))}
          </div>
        </Tile>

        <Tile className="md:col-span-2" delay={0.14} href="/puzzles">
          <FeatureIcon icon={PuzzlePiece} tone="red" size={50} />
          <h3 className="mt-5 font-serif text-[24px] font-medium">Puzzles from your mistakes</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
            Every blunder you review becomes a puzzle, so it never costs you twice.
          </p>
        </Tile>

        <Tile className="md:col-span-2" delay={0.06} href="/puzzles">
          <FeatureIcon icon={Lightning} tone="gold" size={50} />
          <h3 className="mt-5 font-serif text-[24px] font-medium">Themes and Puzzle Dash</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
            Forks, pins, mates in two. Or race the clock for three minutes.
          </p>
        </Tile>
        <Tile className="md:col-span-2" delay={0.12}>
          <FeatureIcon icon={ChalkboardTeacher} tone="violet" size={50} />
          <h3 className="mt-5 font-serif text-[24px] font-medium">A coach that talks</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
            Kibby talks you through each move out loud: the threat, the tactic, the thing you missed.
          </p>
        </Tile>
        <Tile className="md:col-span-2" delay={0.18}>
          <FeatureIcon icon={ShieldCheck} tone="teal" size={50} />
          <h3 className="mt-5 font-serif text-[24px] font-medium">No account needed</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
            The engine runs in your browser. Your games stay on this device unless you sign in to sync them.
          </p>
        </Tile>
      </div>
    </section>
  );
}

function Tile({
  children,
  className = "",
  delay,
  href,
}: {
  children: React.ReactNode;
  className?: string;
  delay: number;
  href?: string;
}) {
  return (
    <motion.div {...reveal} transition={{ duration: 0.7, delay, ease }} className={className}>
      <SpotlightCard href={href} tilt className="block h-full p-6 md:p-7">
        {children}
      </SpotlightCard>
    </motion.div>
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
    <section id="free" className="relative mx-auto max-w-[1180px] px-5 pb-28 md:pb-36">
      <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.25fr]">
        <motion.div {...reveal} transition={{ duration: 0.7, ease }}>
          <Eyebrow>Why free</Eyebrow>
          <h2 className="mt-4 font-serif text-[40px] font-medium leading-[1.04] tracking-tight md:text-[56px]">
            Your browser does the heavy lifting.
          </h2>
          <p className="mt-5 max-w-[44ch] text-[16px] leading-relaxed text-muted">
            Most review sites run the engine on their own servers, and servers cost money, so reviews get rationed.
            Kibitz runs Stockfish on your device instead. There is nothing to ration.
          </p>
        </motion.div>
        <motion.div {...reveal} transition={{ duration: 0.7, delay: 0.1, ease }} className="glass overflow-hidden rounded-[26px]">
          <div className="grid grid-cols-[1.2fr_1fr_1fr] border-b border-line px-5 py-4 text-[13px] font-semibold uppercase tracking-wide text-muted">
            <span />
            <span className="flex items-center gap-2 text-accent">
              <Wordmark showName={false} /> Kibitz
            </span>
            <span>Typical paid site</span>
          </div>
          {ROWS.map(([what, us, them]) => (
            <div key={what} className="grid grid-cols-[1.2fr_1fr_1fr] items-center gap-3 border-b border-line px-5 py-4 text-[14px] last:border-b-0">
              <span className="text-muted">{what}</span>
              <span className="flex items-center gap-2 font-semibold">
                <Check size={16} weight="bold" className="shrink-0 text-[var(--l-best)]" /> {us}
              </span>
              <span className="flex items-center gap-2 text-faint">
                <X size={14} weight="bold" className="shrink-0" /> {them}
              </span>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-[860px] px-5 pb-28">
      <Eyebrow>Questions</Eyebrow>
      <h2 className="mt-3 font-serif text-[36px] font-medium leading-tight tracking-tight md:text-[46px]">Good to know</h2>
      <div className="mt-8 divide-y divide-line rounded-3xl border border-line bg-surface/60">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group px-6 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[16px] font-semibold">
              {q}
              <CaretDown size={18} weight="bold" className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <p className="-mt-1 pb-5 text-[15px] leading-relaxed text-muted">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="mx-auto max-w-[1180px] px-5 pb-24">
      <motion.div
        {...reveal}
        transition={{ duration: 0.8, ease }}
        className="relative overflow-hidden rounded-[34px] border border-[rgb(220_170_72/0.25)] px-8 py-16 md:px-16 md:py-20"
        style={{
          background:
            "radial-gradient(ellipse 60% 90% at 85% 10%, rgb(220 170 72 / 0.2), transparent 60%), radial-gradient(ellipse 50% 80% at 10% 100%, rgb(63 148 89 / 0.25), transparent 60%), var(--surface)",
        }}
      >
        <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
          <div>
            <h2 className="font-serif text-[40px] font-medium leading-[1.04] tracking-tight md:text-[60px]">
              Find the move where
              <br />
              your last game <em className="text-accent">turned.</em>
            </h2>
            <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-muted">Paste it below. It takes about a minute, and it&apos;s free every time.</p>
            <div className="mt-8 max-w-[620px]">
              <PgnStart id="start-again" />
            </div>
          </div>
          <div className="hidden md:block">
            <Coach mood="delighted" size={150} />
          </div>
        </div>
      </motion.div>
    </section>
  );
}

const FOOTER_LINKS: [string, [string, string][]][] = [
  ["Game review", [
    ["Free chess game review", "/free-chess-game-review"],
    ["Chess.com game review", "/chess-com-game-review"],
    ["Lichess game analysis", "/lichess-game-analysis"],
    ["Unlimited chess analysis", "/unlimited-chess-analysis"],
  ]],
  ["Tools", [
    ["Chess blunder checker", "/chess-blunder-checker"],
    ["Chess mistake analyzer", "/chess-mistake-analyzer"],
    ["Chess accuracy calculator", "/chess-accuracy-calculator"],
    ["Rating converter", "/learn/ratings"],
  ]],
  ["Kibitz", [
    ["Blog", "/blog"],
    ["FAQ", "/faq"],
    ["Privacy", "/privacy"],
    ["Puzzles", "/puzzles"],
  ]],
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <nav aria-label="Footer" className="mx-auto grid max-w-[1180px] grid-cols-2 gap-8 px-5 pt-12 text-[14px] sm:grid-cols-3">
        {FOOTER_LINKS.map(([group, links]) => (
          <div key={group}>
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-faint">{group}</p>
            <ul className="mt-2">
              {links.map(([label, href]) => (
                <li key={href}>
                  {/* Tall enough to tap comfortably on a phone */}
                  <Link href={href} className="inline-flex min-h-10 items-center text-muted hover:text-text">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-5 py-10 text-[13px] text-faint md:flex-row md:items-start md:justify-between">
        <div className="max-w-[44ch] space-y-2">
          <Wordmark />
          <p>Free and open source under GPL-3.0.</p>
        </div>
        <p className="max-w-[60ch] leading-relaxed">
          Engine: Stockfish 19 (GPL-3.0). Rules: chess.js. Pieces: Colin M.L. Burnett (CC BY-SA 3.0). Puzzles and game
          import: the Lichess API (puzzles are public domain). Game import: the Chess.com Published-Data API. Full list in
          CREDITS.md.
        </p>
      </div>
    </footer>
  );
}
