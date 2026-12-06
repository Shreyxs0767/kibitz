import { CaretDown, Check, X } from "@phosphor-icons/react/dist/ssr";
import { BOTS } from "@/lib/engine/bots";

const ROWS: [string, string, string][] = [
  ["Full game reviews", "Unlimited", "Often 1 a day free"],
  ["Engine strength", "Stockfish 19, up to depth 20", "Often limited on free plans"],
  ["Move explanations", "Every move", "Often paid"],
  ["Puzzles from your games", "Included", "Often paid"],
  ["Bots to play", `All ${BOTS.length}, from ${BOTS[0].rating} to ${BOTS[BOTS.length - 1].rating}`, "Some often locked"],
  ["Price", "$0, forever", "Often a monthly fee"],
];

const FAQ: [string, string][] = [
  ["Is Kibitz really free?", "Yes. Game reviews, puzzles, bots, the coach and the openings explorer are all free with no daily limit. There is no paid plan."],
  ["Do I need an account?", "No. Everything works straight away and your progress is saved in your browser. You can sign in with your email on Profile to sync it across devices."],
  ["Where can I import games from?", "Chess.com and Lichess (just type your username), or paste any PGN. Games you play against Kibitz bots are saved too."],
  ["How accurate is the review?", "Kibitz runs Stockfish 19, the strongest free engine, right on your device. You choose how deep it thinks."],
  ["Does Coach Kibby really talk?", "Yes, in a natural voice that runs on your device. The voice downloads once (about 90 MB). Pick a different voice on Profile, or tap the speaker under Kibby's face to mute it."],
  ["Where do the puzzles come from?", "From the free Lichess puzzle database: real positions from real games, in 69 themes. Your own mistakes become puzzles too."],
  ["Does it work on my phone?", "Yes. Every page works on phones, tablets and laptops."],
];

/** "Why free" and the FAQ, at the bottom of Home. */
export function WhyFree() {
  return (
    <div className="space-y-12 border-t border-line pt-10">
      <section id="free" className="grid items-start gap-8 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="font-serif text-[30px] font-medium leading-tight tracking-tight">Why is it free?</h2>
          <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-muted">
            Most review sites run the engine on their own servers, and servers cost money, so reviews get rationed.
            Kibitz runs Stockfish on your device instead, so there is nothing to ration.
          </p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-line">
          <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-3 border-b border-line bg-surface px-5 py-3 text-[12px] font-semibold uppercase tracking-wide text-muted">
            <span />
            <span className="text-accent">Kibitz</span>
            <span>Typical paid site</span>
          </div>
          {ROWS.map(([what, us, them]) => (
            <div key={what} className="grid grid-cols-[1.2fr_1fr_1fr] items-center gap-3 border-b border-line px-5 py-3.5 text-[14px] last:border-b-0">
              <span className="text-muted">{what}</span>
              <span className="flex items-center gap-2 font-semibold">
                <Check size={15} weight="bold" className="shrink-0 text-[var(--l-best)]" /> {us}
              </span>
              <span className="flex items-center gap-2 text-faint">
                <X size={13} weight="bold" className="shrink-0" /> {them}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="grid items-start gap-8 lg:grid-cols-[1fr_1.4fr]">
        <h2 className="font-serif text-[30px] font-medium leading-tight tracking-tight">Questions</h2>
        <div className="divide-y divide-line rounded-2xl border border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group px-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-semibold">
                {q}
                <CaretDown size={16} weight="bold" className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="-mt-1 pb-4 text-[14.5px] leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="pb-4 text-[12.5px] leading-relaxed text-faint">
        Kibitz is free and open source under GPL-3.0. Engine: Stockfish 19. Rules: chess.js. Pieces: Colin M.L. Burnett
        (CC BY-SA 3.0). Puzzles and game import: the Lichess API and the Chess.com Published-Data API. Coach voice:
        Kokoro-82M. Full list in CREDITS.md.
      </footer>
    </div>
  );
}
