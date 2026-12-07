"use client";

import { ArrowLeft, ArrowRight, ChevronRight as CaretRight, CircleCheck as CheckCircle, Globe, Sprout as Plant, Sword, Trophy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Coach } from "@/components/review/Coach";
import { fetchChessComPlayer, fetchLichessPlayer, type PlayerCard } from "@/lib/import/players";
import { profileStore, type Profile } from "@/lib/profile";
import { play } from "@/lib/sound";

type Step = "ask" | "connect" | "level" | "done";
const ORDER: Record<Step, number> = { ask: 0, connect: 1, level: 1, done: 2 };

/**
 * First-visit setup, shown over the Home page: have you played online?
 * If yes, link Chess.com / Lichess usernames (public data only, no passwords).
 */
export function Onboarding({ onClose, start = "ask" }: { onClose: () => void; start?: Step }) {
  const [step, setStep] = useState<Step>(start);
  // Start from the names already linked, so "Change" shows them
  const [draft, setDraft] = useState<Partial<Profile>>(() => {
    const { chesscom, lichess } = profileStore.get();
    return { chesscom, lichess };
  });

  const go = (s: Step) => {
    play("click");
    setStep(s);
  };
  // Saves the answers; `onClose` (the final button or Skip) marks setup as finished
  const finish = (extra: Partial<Profile> = {}) => {
    profileStore.set((p) => ({ ...p, ...draft, ...extra }));
    play("sparkle");
    setStep("done");
  };
  const skip = onClose;

  // Rendered on <body>: a blurred or moving parent would otherwise pin this "fixed" layer inside itself
  return createPortal(
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-[rgb(6_8_7/0.72)] p-4 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", duration: 0.5, bounce: 0.18 }}
        className="glass relative w-full max-w-[520px] overflow-hidden rounded-xl p-6 md:p-8"
      >
        {/* Progress bars */}
        <div className="mb-8 flex items-center justify-between">
          {step !== "ask" && step !== "done" ? (
            <button onClick={() => go("ask")} className="pressable grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-2" aria-label="Back">
              <ArrowLeft size={18} />
            </button>
          ) : (
            <span className="h-9 w-9" />
          )}
          <div className="flex gap-1.5" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-1.5 w-8 overflow-hidden rounded-full bg-surface-3">
                <motion.span
                  className="block h-full rounded-full bg-accent"
                  initial={false}
                  animate={{ width: ORDER[step] >= i ? "100%" : "0%" }}
                  transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                />
              </span>
            ))}
          </div>
          {step !== "done" ? (
            <button onClick={skip} className="rounded-lg px-2 py-1 text-[13px] font-medium text-muted hover:text-text">
              Skip
            </button>
          ) : (
            <span className="w-9" />
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24, filter: "blur(4px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: -24, filter: "blur(4px)" }}
            transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
          >
            {step === "ask" && (
              <>
                <div className="mb-6 flex justify-center">
                  <Coach mood="happy" size={72} />
                </div>
                <h2 id="onboarding-title" className="text-center text-[22px] font-semibold tracking-[-0.02em] leading-tight tracking-tight">
                  Have you played chess online?
                </h2>
                <div className="mt-7 space-y-3">
                  <Choice icon={<Globe size={22} />} title="Yes, I have" body="Link your account and we'll turn your real games into training." onClick={() => go("connect")} />
                  <Choice icon={<Plant size={22} />} title="No, not yet" body="New to online chess? We'll help you get started." onClick={() => go("level")} />
                </div>
              </>
            )}

            {step === "connect" && <Connect draft={draft} setDraft={setDraft} onDone={() => finish({ experience: "online" })} />}

            {step === "level" && (
              <>
                <h2 id="onboarding-title" className="text-[22px] font-semibold tracking-[-0.02em] leading-tight tracking-tight">
                  How well do you know chess?
                </h2>
                <p className="mt-2 text-[15px] text-muted">We&apos;ll pick the right bot and puzzles for you.</p>
                <div className="mt-6 space-y-3">
                  <Choice icon={<Plant size={22} />} title="I'm just starting" body="I know how the pieces move, or I'm learning." onClick={() => finish({ experience: "new" })} />
                  <Choice icon={<Sword size={22} />} title="I play for fun" body="Casual games with friends and family." onClick={() => finish({ experience: "casual" })} />
                  <Choice icon={<Trophy size={22} />} title="I play seriously" body="Club, tournaments or lots of study." onClick={() => finish({ experience: "club" })} />
                </div>
              </>
            )}

            {step === "done" && (
              <div className="text-center">
                <motion.div
                  className="mb-5 flex justify-center"
                  initial={{ scale: 0.8, rotate: -8 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", bounce: 0.5, duration: 0.6 }}
                >
                  <Coach mood="delighted" size={88} />
                </motion.div>
                <h2 id="onboarding-title" className="text-[22px] font-semibold tracking-[-0.02em] tracking-tight">
                  You&apos;re all set.
                </h2>
                <p className="mx-auto mt-2 max-w-[36ch] text-[15px] leading-relaxed text-muted">
                  Everything stays on this device. You can change your linked accounts any time on your profile.
                </p>
                <button onClick={onClose} className="btn btn-primary mt-7 h-12 w-full text-[15px]">
                  Go to my dashboard <ArrowRight size={18} />
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

function Choice({ icon, title, body, onClick }: { icon: ReactNode; title: string; body: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="btn btn-ghost group h-auto w-full justify-start gap-4 rounded-xl p-4 text-left">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">{icon}</span>
      <span className="min-w-0 flex-1 whitespace-normal">
        <span className="block text-[16px] font-semibold">{title}</span>
        <span className="mt-0.5 block text-[13px] font-normal leading-snug text-muted">{body}</span>
      </span>
      <CaretRight size={18} className="shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-1" />
    </button>
  );
}

/** Link Chess.com and/or Lichess by username. We look the player up to confirm. */
export function Connect({
  draft,
  setDraft,
  onDone,
  doneLabel = "Continue",
}: {
  draft: Partial<Profile>;
  setDraft: (d: Partial<Profile>) => void;
  onDone: () => void;
  doneLabel?: string;
}) {
  const [found, setFound] = useState<Record<string, PlayerCard>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Record<string, string>>({});

  async function lookUp(site: "chesscom" | "lichess", name: string) {
    if (!name.trim()) return;
    setBusy(site);
    setError((e) => ({ ...e, [site]: "" }));
    try {
      const card = site === "chesscom" ? await fetchChessComPlayer(name) : await fetchLichessPlayer(name);
      setFound((f) => ({ ...f, [site]: card }));
      setDraft({ ...draft, [site]: card.username });
      play("correct");
    } catch (e) {
      setError((er) => ({ ...er, [site]: (e as Error).message }));
      play("wrong");
    } finally {
      setBusy(null);
    }
  }

  const sites = [
    { id: "chesscom" as const, label: "Chess.com username", placeholder: "e.g. hikaru" },
    { id: "lichess" as const, label: "Lichess username", placeholder: "e.g. DrNykterstein" },
  ];

  return (
    <>
      <h2 id="onboarding-title" className="text-[22px] font-semibold tracking-[-0.02em] leading-tight tracking-tight">
        Connect your account
      </h2>
      <p className="mt-2 text-[15px] text-muted">Just your username. We only read public games and ratings.</p>
      <div className="mt-6 space-y-5">
        {sites.map((s) => {
          const card = found[s.id];
          return (
            <form
              key={s.id}
              onSubmit={(e) => {
                e.preventDefault();
                lookUp(s.id, String(new FormData(e.currentTarget).get("name") ?? ""));
              }}
            >
              <label htmlFor={`ob-${s.id}`} className="mb-2 block text-[14px] font-semibold">
                {s.label}
              </label>
              {card ? (
                <div className="flex items-center gap-3 rounded-xl border border-[rgb(61_173_106/0.35)] bg-[rgb(61_173_106/0.08)] p-3">
                  {card.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={card.avatar} alt="" className="h-10 w-10 rounded-xl object-cover" />
                  ) : (
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-surface-3 font-semibold">{card.username[0]}</span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{card.username}</p>
                    <p className="truncate text-[12px] text-muted">
                      {card.ratings.map((r) => `${r.label} ${r.rating}`).join(" · ") || "No rated games yet"}
                    </p>
                  </div>
                  <CheckCircle size={22} className="text-[var(--l-best)]" />
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    id={`ob-${s.id}`}
                    name="name"
                    defaultValue={draft[s.id] ?? ""}
                    placeholder={s.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    className="h-12 min-w-0 flex-1 panel bg-surface-2 px-4 text-[15px] outline-none transition-colors placeholder:text-faint focus:border-line-strong"
                  />
                  <button type="submit" disabled={busy === s.id} className="btn btn-ghost h-12 px-4 text-[14px]">
                    {busy === s.id ? "Looking…" : "Find me"}
                  </button>
                </div>
              )}
              {error[s.id] && (
                <p role="alert" className="mt-2 text-[13px] text-[var(--l-blunder)]">
                  {error[s.id]}
                </p>
              )}
            </form>
          );
        })}
      </div>
      <button onClick={onDone} disabled={!found.chesscom && !found.lichess} className="btn btn-primary mt-7 h-12 w-full text-[15px]">
        {doneLabel} <ArrowRight size={18} />
      </button>
    </>
  );
}
