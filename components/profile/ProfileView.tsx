"use client";

import { Brain, CheckCircle, Fire, HardDrives, Lightning, LinkSimple, PencilSimple, Robot, ShieldCheck, Trash, Trophy } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { Connect } from "@/components/home/Onboarding";
import { Avatar } from "@/components/shell/AppShell";
import { mistakesStore, profileStore, statsStore, useMistakes, useProfile, useStats, type Profile } from "@/lib/profile";
import { play } from "@/lib/sound";

/** Your profile: name, linked accounts and all your Kibitz stats. Everything lives on this device. */
export function ProfileView() {
  const profile = useProfile();
  const stats = useStats();
  const mistakes = useMistakes();
  const [linking, setLinking] = useState(false);
  const [draft, setDraft] = useState<Partial<Profile>>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const name = profile.displayName || profile.chesscom || profile.lichess || "Guest";
  const played = stats.bot.won + stats.bot.lost + stats.bot.drawn;
  const fixed = mistakes.filter((m) => m.solved).length;

  const saveName = (value: string) => profileStore.set((p) => ({ ...p, displayName: value.trim() || undefined }));

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-6 pb-10">
      {/* Identity */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
        className="glass relative overflow-hidden rounded-[30px] p-6 md:p-8"
      >
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgb(241_205_118/0.22),transparent_70%)]" />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="drift">
            <Avatar name={name} size={84} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f1cd76]">Your profile</p>
            <label className="group mt-1 flex items-center gap-2">
              <span className="sr-only">Display name</span>
              <input
                key={profile.displayName ?? ""}
                defaultValue={profile.displayName ?? ""}
                placeholder={name}
                onBlur={(e) => saveName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className="w-full min-w-0 bg-transparent font-serif text-[38px] font-medium leading-tight tracking-tight outline-none placeholder:text-text focus:placeholder:text-faint"
              />
              <PencilSimple size={18} className="shrink-0 text-faint transition-colors group-hover:text-text" />
            </label>
            <p className="mt-1 flex items-center gap-1.5 text-[13.5px] text-muted">
              <HardDrives size={15} /> Saved on this device only. No account, no password.
            </p>
          </div>
        </div>
      </motion.section>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile i={1} icon={<Brain size={18} weight="fill" />} tone="#f1cd76" label="Puzzle rating" value={stats.puzzleRating} />
        <Tile i={2} icon={<Trophy size={18} weight="fill" />} tone="var(--l-best)" label="Puzzles solved" value={stats.puzzlesSolved} sub={`${stats.puzzlesFailed} missed`} />
        <Tile i={3} icon={<Fire size={18} weight="fill" />} tone="#f0a07a" label="Current streak" value={stats.streak} />
        <Tile i={4} icon={<Lightning size={18} weight="fill" />} tone="#f1cd76" label="Best dash" value={stats.bestDash} />
        <Tile i={5} icon={<CheckCircle size={18} weight="fill" />} tone="var(--l-great)" label="Games reviewed" value={stats.reviews} />
        <Tile i={6} icon={<Robot size={18} weight="fill" />} tone="var(--l-book)" label="Bot games" value={played} sub={`${stats.bot.won}W · ${stats.bot.drawn}D · ${stats.bot.lost}L`} />
        <Tile i={7} icon={<ShieldCheck size={18} weight="fill" />} tone="var(--l-blunder)" label="Mistakes fixed" value={fixed} sub={`of ${mistakes.length} saved`} className="col-span-2" />
      </div>

      {/* Linked accounts */}
      <section className="rounded-[26px] border border-line bg-surface p-6 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-[26px] font-medium">Linked accounts</h2>
            <p className="mt-1 text-[14px] text-muted">We read your public games and ratings. Nothing is posted anywhere.</p>
          </div>
          {!linking && (
            <button onClick={() => (play("click"), setDraft({}), setLinking(true))} className="btn btn-ghost h-10 px-4 text-[14px]">
              <LinkSimple size={16} weight="bold" /> {profile.chesscom || profile.lichess ? "Change" : "Link an account"}
            </button>
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {linking ? (
            <motion.div key="form" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mt-5 max-w-[520px]">
              <Connect
                draft={draft}
                setDraft={setDraft}
                doneLabel="Save"
                onDone={() => {
                  profileStore.set((p) => ({ ...p, ...draft, onboarded: true }));
                  play("sparkle");
                  setLinking(false);
                }}
              />
              <button onClick={() => setLinking(false)} className="mt-3 w-full py-2 text-[13px] text-muted hover:text-text">
                Cancel
              </button>
            </motion.div>
          ) : (
            <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-5 grid gap-3 sm:grid-cols-2">
              <Account site="Chess.com" username={profile.chesscom} onUnlink={() => profileStore.set((p) => ({ ...p, chesscom: undefined }))} />
              <Account site="Lichess" username={profile.lichess} onUnlink={() => profileStore.set((p) => ({ ...p, lichess: undefined }))} />
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Data */}
      <section className="rounded-[26px] border border-line bg-surface p-6 shadow-[var(--shadow)]">
        <h2 className="font-serif text-[26px] font-medium">Your data</h2>
        <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-muted">
          Reviews run on your device and your progress is stored in this browser. Clearing your browser data, or using another
          device, starts fresh. Accounts that sync across devices are on the way.
        </p>
        <div className="mt-5">
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[rgb(232_92_74/0.35)] bg-[rgb(232_92_74/0.08)] p-3">
              <p className="mr-auto text-[14px]">Delete all stats, saved mistakes and linked accounts from this device? This can&apos;t be undone.</p>
              <button
                onClick={() => {
                  // An empty object falls back to the default stats when read
                  statsStore.set(() => ({}) as never);
                  mistakesStore.set(() => []);
                  profileStore.set(() => ({ onboarded: false }));
                  play("end");
                  setConfirmReset(false);
                }}
                className="btn h-10 bg-[var(--l-blunder)] px-4 text-[14px] text-white"
              >
                Delete everything
              </button>
              <button onClick={() => setConfirmReset(false)} className="btn btn-ghost h-10 px-4 text-[14px]">
                Keep it
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirmReset(true)} className="btn btn-ghost h-10 px-4 text-[14px] text-[var(--l-blunder)]">
              <Trash size={16} weight="bold" /> Reset my progress
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function Tile({
  i,
  icon,
  tone,
  label,
  value,
  sub,
  className = "",
}: {
  i: number;
  icon: ReactNode;
  tone: string;
  label: string;
  value: number;
  sub?: string;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.04, duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
      className={`rounded-[22px] border border-line bg-surface p-4 shadow-[var(--shadow)] ${className}`}
    >
      <p className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-faint">
        <span style={{ color: tone }}>{icon}</span>
        {label}
      </p>
      <p className="mt-2 font-mono text-[30px] font-semibold leading-none tabular-nums">{value}</p>
      {sub && <p className="mt-1.5 text-[12.5px] text-muted">{sub}</p>}
    </motion.div>
  );
}

function Account({ site, username, onUnlink }: { site: string; username?: string; onUnlink: () => void }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-4 ${username ? "bg-surface-2" : "border border-dashed border-line-strong"}`}>
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-surface-3 font-semibold text-muted">{site[0]}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">{site}</p>
        <p className={`truncate text-[16px] font-semibold ${username ? "" : "text-faint"}`}>{username ?? "Not linked"}</p>
      </div>
      {username && (
        <button onClick={onUnlink} className="rounded-lg px-2.5 py-1.5 text-[13px] text-muted hover:bg-surface-3 hover:text-text">
          Unlink
        </button>
      )}
    </div>
  );
}
