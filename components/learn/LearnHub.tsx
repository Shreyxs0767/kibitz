import { ArrowLeftRight, ArrowRight, BookOpen, Crown, type LucideIcon, NotebookPen } from "lucide-react";
import Link from "next/link";
import { MiniBoard } from "@/components/board/MiniBoard";
import { type Tone, toneVar } from "@/components/ui/FeatureIcon";
import { GLOSSARY } from "@/lib/learn/glossary";
import { convertRating, POOLS, type Pool } from "@/lib/learn/ratings";

// Italian Game after 3.Bc4
const ITALIAN = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3";
const ITALIAN_MOVES = "1.e4 e5 2.Nf3 Nc6 3.Bc4";
const IMMORTAL = "r1bk3r/p2pBpNp/n4n2/1p1NP2P/6P1/3P4/P1P1K3/q5b1 b - - 1 23";
// What a 1200 Chess.com blitz player is elsewhere, from the converter's own table
const RATING_FROM = 1200;
const RATING_PATH: Pool[] = ["ccBlitz", "liBlitz", "fide"];

/** The Learn landing page: openings, classic games, the glossary and the rating converter. */
export function LearnHub() {
  return (
    <div className="w-full space-y-10 pb-10">
      <header className="hero checker-soft checker-soft-diag">
        <h1 className="page-title">Learn</h1>
        <p className="mt-1 max-w-[60ch] text-[15px] text-muted">
          See what masters play in any position, replay famous games, look up any chess word, and find out what your rating means elsewhere.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <Tile
          href="/learn/openings"
          icon={BookOpen}
          tone="teal"
          title="Openings explorer"
          about="Millions of master games. Play any move and see how often it's chosen, how it scores, and the best games that followed."
          cta="Explore openings"
          aside={<MiniBoard fen={ITALIAN} lastMove={{ from: "f1", to: "c4" }} />}
        >
          <p className="mt-3 font-mono text-[13px] text-muted">
            {ITALIAN_MOVES} <span className="font-sans text-faint">· Italian Game</span>
          </p>
        </Tile>

        <Tile
          href="/learn/classics"
          icon={Crown}
          tone="gold"
          title="Classic games"
          about="The Immortal, the Game of the Century, Deep Blue and more, each with a full review."
          cta="Browse games"
          aside={<MiniBoard fen={IMMORTAL} lastMove={{ from: "d6", to: "e7" }} />}
        />

        <Tile href="/learn/ratings" icon={ArrowLeftRight} tone="blue" title="Rating converter" about="Chess.com, Lichess and FIDE side by side." cta="Convert a rating">
          <dl className="mt-4 divide-y divide-line border-y border-line text-[13.5px]">
            {RATING_PATH.map((pool, i) => {
              const value = i === 0 ? RATING_FROM : convertRating(RATING_FROM, RATING_PATH[0], pool);
              if (value == null) return null;
              return (
                <div key={pool} className="flex items-center justify-between py-2">
                  <dt className="text-muted">{POOLS.find((p) => p.id === pool)!.name}</dt>
                  <dd className="font-mono tabular-nums">
                    {i ? "≈ " : ""}
                    {value}
                  </dd>
                </div>
              );
            })}
          </dl>
        </Tile>

        <Tile
          href="/learn/glossary"
          icon={NotebookPen}
          tone="orange"
          title="Chess glossary"
          about={`${GLOSSARY.length} chess words in plain English, from en passant to zugzwang, with puzzles to practise each tactic.`}
          cta="Open the glossary"
        >
          <p className="mt-4 flex flex-wrap gap-1.5">
            {["Fork", "Pin", "Skewer", "Zugzwang", "En passant"].map((w) => (
              <span key={w} className="rounded-full border border-line bg-surface-2/60 px-2.5 py-1 text-[12.5px] text-muted">
                {w}
              </span>
            ))}
          </p>
        </Tile>
      </div>
    </div>
  );
}

function Tile({
  href,
  icon: Icon,
  tone,
  title,
  about,
  cta,
  aside,
  children,
}: {
  href: string;
  icon: LucideIcon;
  tone: Tone;
  title: string;
  about: string;
  cta: string;
  aside?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Link href={href} className="tinted checker-soft checker-soft-diag group relative flex gap-5 panel p-6 transition-colors hover:border-line-strong" style={toneVar(tone)}>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="icon-chip mb-4 !h-11 !w-11 !rounded-xl">
          <Icon size={20} />
        </span>
        <h2 className="text-[19px] font-semibold tracking-[-0.02em]">{title}</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">{about}</p>
        {children}
        <span className="mt-auto pt-5">
          <span className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[14px] font-semibold text-[var(--tone)] transition-colors [background:color-mix(in_srgb,var(--tone)_15%,transparent)] group-hover:[background:color-mix(in_srgb,var(--tone)_24%,transparent)]">
            {cta} <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </span>
      </div>
      {aside && (
        <div className="hidden w-[140px] shrink-0 self-start overflow-hidden rounded-lg shadow-lg ring-1 ring-line transition-transform duration-300 group-hover:-rotate-2 group-hover:scale-[1.03] sm:block">
          {aside}
        </div>
      )}
    </Link>
  );
}
