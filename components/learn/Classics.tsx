"use client";

import { ArrowRight } from "@phosphor-icons/react";
import { Chess } from "chess.js";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { MiniBoard } from "@/components/board/MiniBoard";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { queueReview } from "@/lib/handoff";
import { CLASSICS, classicPgn, type Classic } from "@/lib/learn/classics";
import { play } from "@/lib/sound";

function finalPosition(c: Classic) {
  const chess = new Chess();
  chess.loadPgn(classicPgn(c));
  const last = chess.history({ verbose: true }).at(-1);
  return { fen: chess.fen(), lastMove: last ? { from: last.from, to: last.to } : null, moves: Math.ceil(chess.history().length / 2) };
}

/** Famous games, each one tap away from a full engine review. */
export function Classics() {
  const router = useRouter();
  const finals = useMemo(() => CLASSICS.map(finalPosition), []);

  const review = (c: Classic) => {
    play("click");
    queueReview(classicPgn(c), null);
    router.push("/review");
  };

  return (
    <div className="w-full space-y-8 pb-10">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}>
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f1cd76]">Classic games</p>
        <h1 className="mt-2 font-serif text-[42px] font-medium leading-[1.04] tracking-tight md:text-[52px]">
          Games that <em className="text-[#f1cd76]">changed</em> chess.
        </h1>
        <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-muted">
          Replay the masterpieces with the engine at your side: every sacrifice, every brilliant move, explained.
        </p>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {CLASSICS.map((c, i) => {
          const f = finals[i];
          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 + i * 0.05, duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
            >
              <SpotlightCard tilt className="flex h-full flex-col p-5">
                <div className="board-3d-stage">
                  <div className="board-3d">
                    <MiniBoard fen={f.fen} lastMove={f.lastMove} flipped={c.result === "0-1"} />
                  </div>
                </div>
                <div className="mt-5 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">
                  <span className="font-mono text-[#f1cd76]">{c.year}</span>
                  <span className="truncate">{c.event}</span>
                </div>
                <h2 className="mt-1.5 font-serif text-[23px] font-medium leading-tight">{c.title}</h2>
                <p className="mt-1 text-[13.5px] text-muted">
                  {c.white} <span className="text-faint">vs</span> {c.black}
                </p>
                <p className="mt-3 flex-1 text-[13.5px] leading-relaxed text-muted">{c.story}</p>
                <div className="mt-4 flex items-center justify-between text-[13px]">
                  <span className="font-mono text-faint">
                    {c.result.replace("1/2-1/2", "½–½")} · {f.moves} moves
                  </span>
                  {/* after: stretches the button over the whole card */}
                  <button
                    onClick={() => review(c)}
                    aria-label={`Review ${c.title}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#f1cd76] after:absolute after:inset-0 after:rounded-[26px]"
                  >
                    Review <ArrowRight size={14} weight="bold" />
                  </button>
                </div>
              </SpotlightCard>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
