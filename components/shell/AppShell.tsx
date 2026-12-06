"use client";

import { CaretRight, Fire, MagnifyingGlass, PuzzlePiece } from "@phosphor-icons/react";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Wordmark } from "@/components/Logo";
import { SoundToggle } from "@/components/SoundToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { startCloudSync } from "@/lib/cloud";
import { useProfile, useStats } from "@/lib/profile";
import { play, warmSounds } from "@/lib/sound";
import { isActive, isBoardPage, NAV } from "./nav";
import { openQuickSearch, QuickSearch } from "./QuickSearch";

const pill = { type: "spring", duration: 0.4, bounce: 0.18 } as const;

/**
 * The app frame: a sidebar on laptops (a slim icon rail on board pages)
 * and a top bar plus bottom tabs on phones.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const rail = isBoardPage(pathname);
  useEffect(() => {
    startCloudSync();
    warmSounds();
  }, []);

  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar pathname={pathname} rail={rail} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <main className="flex w-full flex-1 flex-col px-4 pb-24 pt-4 md:px-7 md:pb-8 md:pt-6">{children}</main>
      </div>
      <MobileTabs pathname={pathname} />
      <QuickSearch />
    </div>
  );
}

/** Round avatar with initials on a gold-to-green gradient. */
export function Avatar({ name, size = 36, photo }: { name?: string; size?: number; photo?: string }) {
  const initials = (name || "You").slice(0, 2).toUpperCase();
  if (photo)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a small data URL from the user's own profile
      <img src={photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover ring-2 ring-[rgb(255_255_255/0.08)]" style={{ width: size, height: size }} />
    );
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-semibold text-[#1b1406] ring-2 ring-[rgb(255_255_255/0.08)]"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: "linear-gradient(140deg, #f3d488, #c9922f 55%, #3f9459)",
      }}
    >
      {initials}
    </span>
  );
}

/** A thin gold ring around the avatar, like a frame around a piece. */
function GoldRing({ children }: { children: React.ReactNode }) {
  return <span className="grid shrink-0 rounded-full p-[2px]" style={{ background: "conic-gradient(from 210deg, #f3d488, #c9922f, #6b4a12, #f3d488)" }}>{children}</span>;
}

function Sidebar({ pathname, rail }: { pathname: string; rail: boolean }) {
  // Wide sidebar with labels on big screens, except on board pages
  const wide = rail ? "" : "xl:w-[248px] xl:px-4";
  const label = rail ? "sr-only" : "sr-only xl:not-sr-only";
  const align = rail ? "justify-center" : "justify-center xl:justify-start";
  const profile = useProfile();
  const stats = useStats();
  const name = profile.displayName || profile.chesscom || profile.lichess || "Guest";

  return (
    <aside
      className={`sticky top-0 z-30 hidden h-dvh w-[78px] shrink-0 flex-col border-r border-line px-3 py-5 md:flex ${wide}`}
      style={{
        background:
          "linear-gradient(180deg, rgb(220 170 72 / 0.05), transparent 30%), linear-gradient(0deg, rgb(63 148 89 / 0.06), transparent 40%), var(--sidebar)",
      }}
      aria-label="Main"
    >
      <Link href="/" className={`pressable mb-9 flex rounded-xl px-2 ${align}`} aria-label="Kibitz home page">
        <span className={rail ? "" : "xl:hidden"}>
          <Wordmark showName={false} />
        </span>
        {!rail && (
          <span className="hidden xl:block">
            <Wordmark />
          </span>
        )}
      </Link>

      <button
        type="button"
        onClick={openQuickSearch}
        aria-label="Search Kibitz (Command K)"
        title="Search (⌘K)"
        className={`pressable mb-4 flex h-11 items-center gap-3 rounded-2xl border border-line bg-surface-2/50 px-3 text-[14px] text-muted hover:text-text ${align}`}
      >
        <MagnifyingGlass size={19} className="shrink-0" />
        <span className={rail ? "sr-only" : "hidden flex-1 text-left xl:block"}>Search</span>
        <kbd className={rail ? "hidden" : "hidden rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] text-faint xl:block"}>⌘K</kbd>
      </button>

      <LayoutGroup id="sidebar">
        <nav className="flex flex-col gap-1.5">
          {NAV.map(({ href, label: text, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => !active && play("click")}
                aria-current={active ? "page" : undefined}
                className={`group relative flex h-12 items-center gap-3 rounded-2xl px-3 text-[15px] font-medium transition-colors duration-150 ${align} ${
                  active ? "text-text" : "text-muted hover:bg-surface-2/60 hover:text-text"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={pill}
                    className="absolute inset-0 rounded-2xl border border-[rgb(220_170_72/0.22)]"
                    style={{
                      background: "linear-gradient(100deg, rgb(220 170 72 / 0.16), rgb(220 170 72 / 0.03) 70%)",
                      boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.06), 0 10px 30px -12px rgb(220 170 72 / 0.35)",
                    }}
                  >
                    <span className="absolute inset-y-3 -left-px w-[3px] rounded-full bg-accent shadow-[0_0_12px_var(--accent)]" />
                  </motion.span>
                )}
                <Icon
                  size={23}
                  weight={active ? "fill" : "duotone"}
                  className={`relative shrink-0 transition-transform duration-200 group-hover:scale-110 ${active ? "text-accent" : ""}`}
                />
                {/* wrapper keeps the label above the pill: not-sr-only resets position to static */}
                <span className="relative">
                  <span className={label}>{text}</span>
                </span>
                {/* Name pops out beside the rail on hover */}
                <span
                  aria-hidden
                  className={`pointer-events-none absolute left-full top-1/2 z-40 ml-3 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-lg border border-line bg-surface-3 px-2.5 py-1 text-[13px] text-text opacity-0 shadow-lg transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100 ${
                    rail ? "" : "xl:hidden"
                  }`}
                >
                  {text}
                </span>
              </Link>
            );
          })}
        </nav>
      </LayoutGroup>

      {/* Narrow sidebar and board pages: icons only */}
      <div className={`mt-auto flex flex-col gap-3 border-t border-line pt-4 ${rail ? "" : "xl:hidden"}`}>
        <div className="flex flex-col items-center gap-1">
          <SoundToggle />
          <ThemeToggle />
        </div>
        <Link
          href="/profile"
          onClick={() => play("click")}
          className={`pressable flex justify-center rounded-2xl p-1.5 hover:bg-surface-2 ${isActive(pathname, "/profile") ? "bg-surface-2" : ""}`}
          aria-label="Your profile"
        >
          <GoldRing>
            <Avatar name={name} photo={profile.photo} size={34} />
          </GoldRing>
        </Link>
      </div>

      {/* Wide sidebar: a small player card with your numbers and the toggles */}
      {!rail && (
        <div className="relative mt-auto hidden overflow-hidden rounded-[22px] border border-line p-1.5 xl:block" style={{ background: "linear-gradient(160deg, rgb(220 170 72 / 0.09), transparent 55%), var(--surface)" }}>
          <div className="pointer-events-none absolute -left-8 -top-10 h-28 w-28 rounded-full bg-[radial-gradient(circle,rgb(241_205_118/0.18),transparent_70%)]" />
          <Link
            href="/profile"
            onClick={() => play("click")}
            className={`pressable group relative flex items-center gap-3 rounded-2xl p-2 hover:bg-surface-2 ${isActive(pathname, "/profile") ? "bg-surface-2" : ""}`}
            aria-label="Your profile"
          >
            <GoldRing>
              <Avatar name={name} photo={profile.photo} size={40} />
            </GoldRing>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-serif text-[17px] font-medium leading-tight">{name}</span>
              <span className="mt-0.5 flex items-center gap-1 whitespace-nowrap text-[12px] text-muted" title="Your puzzle rating">
                <PuzzlePiece size={13} weight="fill" className="text-accent" />
                Puzzles <span className="font-mono font-semibold text-text">{stats.puzzleRating}</span>
              </span>
            </span>
            <CaretRight size={14} weight="bold" className="shrink-0 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-text" />
          </Link>
          <div className="relative mt-1 flex items-center justify-between border-t border-line px-2 pt-1">
            <span className="flex items-center gap-1 text-[12px] text-muted" title="Puzzles solved in a row">
              <Fire size={14} weight="fill" className={stats.streak ? "text-[#f0a07a]" : "text-faint"} />
              <span className="font-mono font-semibold text-text">{stats.streak}</span> streak
            </span>
            <span className="flex">
              <SoundToggle />
              <ThemeToggle />
            </span>
          </div>
        </div>
      )}
    </aside>
  );
}

function MobileTopBar() {
  const profile = useProfile();
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-glass px-4 backdrop-blur-xl md:hidden">
      <Link href="/" className="pressable rounded-lg" aria-label="Kibitz home page">
        <Wordmark />
      </Link>
      <div className="flex items-center gap-1">
        <button type="button" onClick={openQuickSearch} aria-label="Search Kibitz" className="pressable grid h-9 w-9 place-items-center rounded-full text-muted hover:text-text">
          <MagnifyingGlass size={19} />
        </button>
        <SoundToggle />
        <ThemeToggle />
        <Link href="/profile" aria-label="Your profile" className="pressable ml-1 rounded-full">
          <Avatar name={profile.displayName || profile.chesscom || profile.lichess || "Guest"} size={30} photo={profile.photo} />
        </Link>
      </div>
    </header>
  );
}

function MobileTabs({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-glass px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 backdrop-blur-xl md:hidden"
    >
      <LayoutGroup id="tabs">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold ${
                active ? "text-accent" : "text-muted"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="tab-pill-mobile"
                  transition={pill}
                  className="absolute inset-x-2 inset-y-0.5 rounded-xl"
                  style={{ background: "linear-gradient(180deg, rgb(220 170 72 / 0.16), rgb(220 170 72 / 0.04))" }}
                />
              )}
              <Icon size={22} weight={active ? "fill" : "duotone"} className="relative" />
              <span className="relative">{label}</span>
            </Link>
          );
        })}
      </LayoutGroup>
    </nav>
  );
}
