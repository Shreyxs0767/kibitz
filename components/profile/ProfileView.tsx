"use client";

import { Brain, Camera, CircleCheck as CheckCircle, CloudCheck, CloudOff as CloudSlash, CloudUpload as CloudArrowUp, Mail as EnvelopeSimple, Flame as Fire, HardDrive as HardDrives, LogOut as SignOut, Zap as Lightning, Link as LinkSimple, Pencil as PencilSimple, Bot as Robot, ShieldCheck, Trash2 as Trash, Trophy, AudioLines, Play as PlayIcon, Database, Grid3x3, MousePointerClick, Timer, CircleDot, Crown } from "lucide-react";
import { setBoardPref, useBoardPrefs, type BoardPrefs } from "@/lib/boardPrefs";
import { KnightGlyph, PawnIcon } from "@/components/shell/PawnIcon";
import { toneVar, type Tone } from "@/components/ui/FeatureIcon";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useState, useSyncExternalStore, type ReactNode } from "react";
import { Connect } from "@/components/home/Onboarding";
import { AvatarPicker } from "@/components/profile/AvatarPicker";
import { Avatar } from "@/components/shell/AppShell";
import { cloudEnabled, deleteAllProgress, sendSignInEmail, signOut, syncsHistory, useCloud, verifyCode } from "@/lib/cloud";
import { BotAvatar } from "@/components/play/BotAvatar";
import { BOTS } from "@/lib/engine/bots";
import { profileStore, useMistakes, useProfile, useStats, type Profile } from "@/lib/profile";
import { play } from "@/lib/sound";
import { setVoiceName, setVoiceOn, speak, useVoice, VOICES } from "@/lib/speech";

/** Your profile: name, linked accounts and all your Kibitz stats. Everything lives on this device. */
export function ProfileView() {
  const profile = useProfile();
  const stats = useStats();
  const mistakes = useMistakes();
  const [linking, setLinking] = useState(false);
  const [draft, setDraft] = useState<Partial<Profile>>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const signedIn = !!useCloud().user;
  const [picking, setPicking] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);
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
        className="glass relative overflow-hidden rounded-xl p-6 md:p-8"
      >
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="flex shrink-0 flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="group relative rounded-full focus-visible:ring-2 focus-visible:ring-accent"
              title="Change profile picture"
              aria-label="Change profile picture"
            >
              <Avatar name={name} size={84} photo={profile.photo} avatar={profile.avatar} />
              <span className="absolute inset-0 grid place-items-center rounded-full bg-black/55 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                <Camera size={24} />
              </span>
              <span className="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full bg-text text-[#1b1406] ring-2 ring-[var(--surface)]">
                <PencilSimple size={13} />
              </span>
            </button>
            <button type="button" onClick={() => setPicking(true)} className="min-h-10 px-2 text-[12px] text-faint hover:text-text">
              Change avatar
            </button>
          </div>
          <AvatarPicker open={picking} onClose={closePicker} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-muted">Your profile</p>
            <label className="group mt-1 flex items-center gap-2">
              <span className="sr-only">Display name</span>
              <input
                key={profile.displayName ?? ""}
                defaultValue={profile.displayName ?? ""}
                placeholder={name}
                onBlur={(e) => saveName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className="w-full min-w-0 bg-transparent text-[22px] font-semibold tracking-[-0.02em] leading-tight tracking-tight outline-none placeholder:text-text focus:placeholder:text-faint"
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
        <Tile i={1} icon={<Brain size={18} />} tone="orange" label="Puzzle rating" value={stats.puzzleRating} />
        <Tile i={2} icon={<Trophy size={18} />} tone="gold" label="Puzzles solved" value={stats.puzzlesSolved} sub={`${stats.puzzlesFailed} missed`} />
        <Tile i={3} icon={<Fire size={18} />} tone="red" label="Current streak" value={stats.streak} />
        <Tile i={4} icon={<Lightning size={18} />} tone="gold" label="Best dash" value={stats.bestDash} />
        <Tile i={5} icon={<CheckCircle size={18} />} tone="blue" label="Games reviewed" value={stats.reviews} />
        <Tile i={6} icon={<Robot size={18} />} tone="violet" label="Bot games" value={played} sub={`${stats.bot.won}W · ${stats.bot.drawn}D · ${stats.bot.lost}L`} />
        <Tile i={7} icon={<ShieldCheck size={18} />} tone="green" label="Mistakes fixed" value={fixed} sub={`of ${mistakes.length} saved`} className="col-span-2" />
      </div>

      {/* Score against each bot */}
      {BOTS.some((b) => stats.bots[b.id]) && (
        <section className="panel p-6">
          <H icon={<Robot size={18} />} tone="violet">Your score vs each bot</H>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {BOTS.filter((b) => stats.bots[b.id]).map((b) => {
              const s = stats.bots[b.id];
              return (
                <li
                  key={b.id}
                  className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5"
                  style={{ backgroundImage: `linear-gradient(110deg, color-mix(in srgb, ${b.colors[0]} 16%, transparent), transparent 60%)` }}
                >
                  <BotAvatar bot={b} size={36} round />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{b.name}</span>
                    <span className="font-mono text-[12px] text-faint">{b.rating}</span>
                  </span>
                  <span className="flex gap-1.5 font-mono text-[12.5px] font-semibold tabular-nums">
                    {(
                      [
                        [s.won, "W", "var(--l-best)"],
                        [s.drawn, "D", "var(--muted)"],
                        [s.lost, "L", "var(--l-blunder)"],
                      ] as const
                    ).map(([n, k, c]) => (
                      <span key={k} className="rounded-md px-2 py-1" style={{ color: c, background: `color-mix(in srgb, ${c} 14%, transparent)` }}>
                        {n}
                        {k}
                      </span>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Linked accounts */}
      <section className="panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <H icon={<LinkSimple size={18} />} tone="green">Linked accounts</H>
            <p className="mt-1 text-[14px] text-muted">We read your public games and ratings. Nothing is posted anywhere.</p>
          </div>
          {!linking && (
            <button onClick={() => (play("click"), setDraft({}), setLinking(true))} className="btn btn-ghost h-10 px-4 text-[14px]">
              <LinkSimple size={16} /> {profile.chesscom || profile.lichess ? "Change" : "Link an account"}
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

      <CloudSection />

      <BoardSection />
      <VoiceSection />

      {/* Data */}
      <section className="tinted panel p-6" style={toneVar("red")}>
        <H icon={<Database size={18} />} tone="red">Your data</H>
        <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-muted">
          Reviews run on your device and your progress is stored in this browser. Without signing in, clearing your browser data or
          using another device starts fresh. Your theme, sound and voice settings stay as they are after a reset.
        </p>
        <div className="mt-5">
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[rgb(232_92_74/0.35)] bg-[rgb(232_92_74/0.08)] p-3">
              <p className="mr-auto text-[14px]">
                Delete your profile, linked accounts, stats, puzzle rating, saved mistakes, bot games, weakness and skill history and training
                {signedIn ? " from this device and your account" : " from this device"}? This can&apos;t be undone.
              </p>
              <button
                onClick={() => {
                  deleteAllProgress();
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
              <Trash size={16} /> Reset my progress
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

/** A section title with its own coloured icon. */
function H({ icon, tone, children }: { icon: ReactNode; tone: Tone; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-3 text-[22px] font-semibold tracking-[-0.02em]" style={toneVar(tone)}>
      <span className="icon-chip">{icon}</span>
      {children}
    </h2>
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
  tone: Tone;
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
      className={`tinted panel p-4 ${className}`}
      style={toneVar(tone)}
    >
      <p className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
        <span className="icon-chip !h-8 !w-8 !rounded-lg">{icon}</span>
        {label}
      </p>
      <p className="mt-3 font-mono text-[30px] font-semibold leading-none tabular-nums">{value}</p>
      {sub && <p className="mt-1.5 text-[12.5px] text-muted">{sub}</p>}
    </motion.div>
  );
}

function Account({ site, username, onUnlink }: { site: string; username?: string; onUnlink: () => void }) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl p-4 ${username ? "tinted border border-line" : "border border-dashed border-line-strong"}`}
      style={toneVar(site === "Lichess" ? "blue" : "green")}
    >
      <span className="icon-chip !h-11 !w-11 !rounded-xl">{site === "Lichess" ? <KnightGlyph size={20} /> : <PawnIcon size={20} />}</span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[12px] font-medium text-faint">
          {site}
          {username && <span className="h-1.5 w-1.5 rounded-full bg-[var(--l-best)]" aria-label="linked" />}
        </p>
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

/** Pick Kibby's voice and hear it before you choose. */
const BOARD_OPTIONS: [keyof BoardPrefs, string, string, ReactNode, Tone][] = [
  ["premoves", "Pre-moves", "Against a bot, make your next move while it's still thinking. Right-click to cancel.", <Timer key="t" size={17} />, "orange"],
  [
    "drawing",
    "Arrows and highlights",
    "Right-click a square to mark it red, or drag with the right button for an arrow. Hold Shift, Alt or Ctrl for green, blue or yellow. Any click clears them.",
    <MousePointerClick key="m" size={17} />,
    "red",
  ],
  ["legalDots", "Show legal moves", "Dots on the squares the piece you picked up can go to.", <CircleDot key="c" size={17} />, "green"],
  [
    "autoQueen",
    "Always promote to queen",
    "Off: when a pawn reaches the end you pick a queen, rook, bishop or knight. On: it becomes a queen straight away.",
    <Crown key="q" size={17} />,
    "gold",
  ],
];

/** Chess-site basics: pre-moves, right-click arrows and highlights, legal move dots. */
function BoardSection() {
  const prefs = useBoardPrefs();
  return (
    <section className="panel p-6">
      <H icon={<Grid3x3 size={18} />} tone="orange">Board</H>
      <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-muted">How the board behaves when you play and review. Saved on this device.</p>
      <ul className="mt-5 space-y-2.5">
        {BOARD_OPTIONS.map(([key, title, blurb, icon, tone]) => {
          const on = prefs[key];
          return (
            <li key={key} style={toneVar(tone)}>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => setBoardPref(key, !on)}
                className={`pressable flex w-full items-center gap-3.5 rounded-xl border p-4 text-left transition-colors ${on ? "tinted border-line-strong" : "border-line bg-surface-2/60"}`}
              >
                <span className="icon-chip shrink-0">{icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-semibold">{title}</span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{blurb}</span>
                </span>
                {/* The switch itself */}
                <span
                  aria-hidden
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-[var(--tone)]" : "bg-surface-3"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-[22px]" : "translate-x-0.5"}`} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function VoiceSection() {
  const voice = useVoice();
  if (!voice.supported) return null;
  return (
    <section className="panel p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <H icon={<AudioLines size={18} />} tone="teal">Kibby&apos;s voice</H>
          <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-muted">
            Kibby reads each comment aloud with a natural voice that runs on your device. The first time, it downloads once (90–300 MB, depending on your device).
          </p>
        </div>
        <button type="button" onClick={() => setVoiceOn(!voice.on)} aria-pressed={voice.on} className="btn btn-ghost h-10 px-4 text-[14px]">
          {voice.on ? "Voice on" : "Voice off"}
        </button>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {[{ id: "mix", name: "Mix it up", blurb: "A woman and a man take turns, one per game" } as const, ...VOICES].map((v) => {
          const active = voice.choice === v.id;
          return (
            <button
              key={v.id}
              type="button"
              disabled={!voice.on}
              onClick={() => {
                setVoiceName(v.id);
                speak(`Hey, I'm Kibby! Let's look at your game together and find the moments that really mattered.`);
              }}
              aria-pressed={active}
              style={toneVar("teal")}
              className={`pressable flex items-center gap-3 rounded-xl border p-4 text-left disabled:opacity-50 ${
                active ? "tinted !border-[var(--tone)]" : "border-line bg-surface-2/60 hover:border-line-strong"
              }`}
            >
              <span className="icon-chip">
                <AudioLines size={17} className={active && voice.talking ? "animate-pulse" : ""} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">{v.name}</span>
                <span className="block text-[13px] text-muted">{v.blurb}</span>
              </span>
              <span
                className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-semibold ${active ? "text-[var(--tone)] [background:color-mix(in_srgb,var(--tone)_16%,transparent)]" : "text-muted"}`}
              >
                {active ? (voice.talking ? "Speaking…" : "Selected") : (
                  <>
                    <PlayIcon size={12} /> Listen
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {voice.on && voice.loading !== null && <p className="mt-3 text-[13px] text-muted">Downloading the voice… {voice.loading}%</p>}
    </section>
  );
}

const noop = () => () => {};

/** Optional sign-in so your progress follows you to other devices. */
function CloudSection() {
  const cloud = useCloud();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // An expired or already-used email link comes back as #error_description=…
  const linkError = useSyncExternalStore(
    noop,
    () => new URLSearchParams(location.hash.slice(1)).get("error_description"),
    () => null,
  );

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const status = {
    off: "",
    syncing: "Syncing…",
    synced: "Everything is synced.",
    error: "Couldn't sync just now. Your progress is safe here, and we'll try again on your next change.",
  }[cloud.status];

  return (
    <section className="relative overflow-hidden panel p-6">
      <div className="relative">
        <H icon={<CloudArrowUp size={18} />} tone="blue">Sync across devices</H>
        <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-muted">
          Sign in with your email to take your progress to any phone or computer. No password.
        </p>
        <ul className="mt-3 grid max-w-[620px] gap-x-6 gap-y-1 text-[13px] text-muted sm:grid-cols-2">
          {[
            "Profile and linked accounts",
            "Stats and puzzle rating",
            "Saved mistakes",
            ...(syncsHistory() ? ["Weakness and skill history", "Puzzle training"] : []),
          ].map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <CheckCircle size={14} className="shrink-0 text-[var(--l-best)]" /> {t}
            </li>
          ))}
        </ul>
        <p className="mt-2 max-w-[60ch] text-[12.5px] leading-relaxed text-faint">
          Stays on this device: bot games, your theme, sound and voice settings{syncsHistory() ? "" : ", weakness history and puzzle training"}. Game
          moves are never uploaded; the weakness history is one short summary per game.
        </p>

        <div className="mt-5 max-w-[520px]">
          {!cloudEnabled ? (
            <p className="flex items-center gap-2 rounded-xl bg-surface-2 p-4 text-[13.5px] text-muted">
              <CloudSlash size={18} className="shrink-0 text-faint" /> Sign-in isn&apos;t switched on for this copy of Kibitz yet.
            </p>
          ) : !cloud.ready ? (
            <div className="skeleton h-[52px] rounded-xl" />
          ) : cloud.user ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 p-4">
              <CloudCheck size={26} className="shrink-0 text-[var(--l-best)]" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{cloud.user.email}</p>
                <p className={`text-[13px] ${cloud.status === "error" ? "text-[var(--l-mistake)]" : "text-muted"}`} aria-live="polite">
                  {status}
                </p>
              </div>
              <button onClick={() => run(signOut)} disabled={busy} className="btn btn-ghost h-10 px-4 text-[14px]">
                <SignOut size={16} /> Sign out
              </button>
            </div>
          ) : sentTo ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(() => verifyCode(sentTo, code));
              }}
              className="space-y-3"
            >
              <p className="flex gap-2 rounded-xl bg-surface-2 p-4 text-[14px] leading-relaxed">
                <EnvelopeSimple size={20} className="mt-0.5 shrink-0 text-muted" />
                <span>
                  We emailed <strong>{sentTo}</strong>. Tap the link in it, or type the code from the email here.
                </span>
              </p>
              <label className="block">
                <span className="text-[13px] font-semibold text-muted">Code from the email</span>
                <div className="mt-1.5 flex gap-2">
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    className="h-12 min-w-0 flex-1 panel-strong bg-surface-2 px-4 font-mono text-[20px] tracking-[0.3em] outline-none focus:border-gold"
                  />
                  <button type="submit" disabled={busy || code.length < 6} className="btn btn-primary h-12 px-5 text-[14px] disabled:opacity-50">
                    {busy ? "Checking…" : "Sign in"}
                  </button>
                </div>
              </label>
              <button type="button" onClick={() => (setSentTo(null), setCode(""), setError(null))} className="text-[13px] text-muted hover:text-text">
                Use a different email
              </button>
              {error && <p className="text-[13px] text-[var(--l-mistake)]">{error}</p>}
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const to = email.trim();
                run(async () => {
                  await sendSignInEmail(to);
                  setSentTo(to);
                });
              }}
              className="space-y-2"
            >
              <label className="block">
                <span className="text-[13px] font-semibold text-muted">Email</span>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="h-12 min-w-0 flex-1 panel-strong bg-surface-2 px-4 text-[15px] outline-none focus:border-gold"
                  />
                  <button type="submit" disabled={busy} className="btn btn-primary h-12 px-5 text-[14px] disabled:opacity-50">
                    {busy ? "Sending…" : "Email me a link"}
                  </button>
                </div>
              </label>
              {linkError && !error && (
                <p className="text-[13px] text-[var(--l-mistake)]">
                  That sign-in link didn&apos;t work ({linkError.toLowerCase()}). Send yourself a new one; links only work once and expire after an hour.
                </p>
              )}
              {error && <p className="text-[13px] text-[var(--l-mistake)]">{error}</p>}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
