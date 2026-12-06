import Link from "next/link";
import { Coach } from "@/components/review/Coach";

/** Placeholder for a section that's planned but not built yet. */
export function ComingSoon({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-1 flex-col items-start justify-center gap-5 py-10">
      <Coach mood="thinking" size={72} />
      <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-accent">{eyebrow}</p>
      <h1 className="font-serif text-4xl font-medium leading-[1.08] tracking-tight md:text-5xl">{title}</h1>
      <p className="max-w-[52ch] text-[16px] leading-relaxed text-muted">{body}</p>
      <Link
        href="/review"
        className="pressable mt-2 rounded-xl bg-primary px-5 py-3 text-[15px] font-semibold text-primary-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_12px_28px_-12px_var(--primary)] hover:bg-primary-hover"
      >
        Review a game meanwhile
      </Link>
    </div>
  );
}
