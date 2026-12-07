import Link from "next/link";
import type { SeoPage } from "@/lib/content/seo";

/** Questions and answers as plain open/close rows. */
export function FaqList({ faq, title = "Questions" }: { faq: [string, string][]; title?: string }) {
  return (
    <section className="mt-14">
      <h2 className="font-serif text-[30px] font-medium tracking-tight">{title}</h2>
      <div className="mt-5 divide-y divide-line rounded-3xl border border-line bg-surface/60">
        {faq.map(([q, a]) => (
          <details key={q} className="group px-6 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[16px] font-semibold">
              {q}
              <span aria-hidden className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-45">+</span>
            </summary>
            <p className="-mt-1 pb-5 text-[15px] leading-relaxed text-muted">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** The closing nudge on every reading page: back to the PGN box on the home page. */
export function ReviewCta() {
  return (
    <div className="glass mt-14 rounded-[26px] px-6 py-8 text-center">
      <p className="font-serif text-[26px] font-medium tracking-tight">Review your own game now</p>
      <p className="mt-2 text-[15px] text-muted">Paste a PGN or import from Chess.com or Lichess. Free, no account.</p>
      <Link href="/#start" className="btn btn-primary mt-5 inline-flex h-12 px-6 text-[15px]">
        Review my game
      </Link>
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
