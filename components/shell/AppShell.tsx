"use client";

import { ArrowLeft, Link2, Pencil, Search } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { LogoMark, Wordmark } from "@/components/Logo";
import { SoundToggle } from "@/components/SoundToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AvatarArt, AvatarPicker, AVATARS } from "@/components/profile/AvatarPicker";
import { toneVar } from "@/components/ui/FeatureIcon";
import { startCloudSync } from "@/lib/cloud";
import { useProfile } from "@/lib/profile";
import { play, warmSounds } from "@/lib/sound";
import { isActive, isBoardPage, NAV } from "./nav";
import { openQuickSearch, QuickSearch } from "./QuickSearch";

const slide = { type: "spring", duration: 0.35, bounce: 0.1 } as const;

/**
 * The app frame: a frosted left sidebar on laptops (a slim icon rail on board pages),
 * and a top bar plus bottom tabs on phones.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const rail = isBoardPage(pathname);
  const [picking, setPicking] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);
  const openPicker = () => {
    play("click");
    setPicking(true);
  };
  useEffect(() => {
    startCloudSync();
    warmSounds();
  }, []);

  return (
    <div className="flex min-h-dvh w-full">
      <Backdrop />
      <Sidebar pathname={pathname} rail={rail} onAvatar={openPicker} />
      <div className={`flex min-w-0 flex-1 flex-col ${rail ? "md:pl-[76px]" : "md:pl-[240px]"}`}>
        <MobileTop onAvatar={openPicker} />
        <main
          className={`mx-auto flex w-full flex-1 flex-col px-4 pb-28 pt-5 md:px-10 md:pb-16 md:pt-10 ${rail ? "max-w-[1440px]" : "max-w-[1180px]"}`}
        >
          <BackLink pathname={pathname} />
          {children}
        </main>
      </div>
      <MobileTabs pathname={pathname} />
      <QuickSearch />
      <AvatarPicker open={picking} onClose={closePicker} />
    </div>
  );
}

/** On a page inside a section (a puzzle mode, a Learn tool, your profile), a way back to where it came from. */
function BackLink({ pathname }: { pathname: string }) {
  const parent = NAV.find((n) => pathname.startsWith(`${n.href}/`)) ?? (pathname === "/profile" ? NAV[0] : null);
  if (!parent) return null;
  return (
    <Link
      href={parent.href}
      onClick={() => play("click")}
      className="-ml-2 mb-3 inline-flex h-9 w-fit items-center gap-1.5 rounded-lg px-2.5 text-[13.5px] font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-text"
    >
      <ArrowLeft size={15} /> Back to {parent.label}
    </Link>
  );
}

/** Round avatar: the chosen art, a photo, or initials on a plain tile. */
export function Avatar({ name, size = 36, photo, avatar }: { name?: string; size?: number; photo?: string; avatar?: string }) {
  if (avatar && !photo && AVATARS[avatar]) return <AvatarArt id={avatar} size={size} />;
  const initials = (name || "You").slice(0, 2).toUpperCase();
  if (photo)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a small data URL from the user's own profile
      <img src={photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    );
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-surface-3 font-semibold text-text"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials}
    </span>
  );
}

function useName() {
  const profile = useProfile();
  return { profile, name: profile.displayName || profile.chesscom || profile.lichess || "Guest" };
}

/** Your avatar; clicking it opens the avatar picker. A pencil shows on hover. */
function AvatarButton({ size, onClick }: { size: number; onClick: () => void }) {
  const { profile, name } = useName();
  return (
    <button
      type="button"
      onClick={onClick}
      className="pressable group/avatar relative shrink-0 rounded-full ring-1 ring-line-strong focus-visible:ring-2 focus-visible:ring-text"
      aria-label="Change profile picture"
      title="Change profile picture"
    >
      <Avatar name={name} photo={profile.photo} avatar={profile.avatar} size={size} />
      <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-text text-bg opacity-0 transition-opacity duration-150 group-hover/avatar:opacity-100 group-focus-visible/avatar:opacity-100">
        <Pencil size={9} />
      </span>
    </button>
  );
}

/** Three slow, soft colour pools behind everything, so the glass always has something to frost. */
function Backdrop() {
  const orb = "absolute rounded-full";
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className={`${orb} drift -left-[12%] -top-[20%] h-[70vh] w-[60vw]`} style={{ background: "radial-gradient(closest-side, var(--orb-a), transparent)" }} />
      <div className={`${orb} drift-slow -right-[10%] top-[25%] h-[65vh] w-[50vw]`} style={{ background: "radial-gradient(closest-side, var(--orb-b), transparent)" }} />
      <div className={`${orb} drift left-[20%] -bottom-[25%] h-[60vh] w-[55vw]`} style={{ background: "radial-gradient(closest-side, var(--orb-c), transparent)" }} />
    </div>
  );
}

function Sidebar({ pathname, rail, onAvatar }: { pathname: string; rail: boolean; onAvatar: () => void }) {
  const { name, profile } = useName();
  const linked = !!(profile.chesscom || profile.lichess);
  const onProfile = isActive(pathname, "/profile");
  // On board pages the rail slides out to the full sidebar while the pointer (or keyboard focus) is on it
  // Remembers which page it was opened on: a click that moves to a new page folds the rail at once,
  // and it only opens again when the pointer leaves and comes back
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (on: boolean) => setOpenOn(on ? pathname : null);
  const slim = rail && !open;
  return (
    <aside
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setOpen(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      className={`glass checker-soft checker-soft-diag checker-soft-up fixed inset-y-0 left-0 z-40 hidden flex-col !border-y-0 !border-l-0 py-5 transition-[width] duration-200 ease-[var(--ease-out)] md:flex ${
        slim ? "w-[76px] items-center px-3" : "w-[240px] px-4"
      } ${rail && open ? "!shadow-[24px_0_60px_-20px_rgb(0_0_0/0.5)]" : ""}`}
    >
      <Link href="/" className={`rounded-lg ${slim ? "" : "px-2"}`} aria-label="Kibitz home page">
        {slim ? <LogoMark size={30} /> : <Wordmark />}
      </Link>

      <button
        type="button"
        onClick={openQuickSearch}
        aria-label="Search Kibitz (Command K)"
        title="Search (⌘K)"
        className={`glass mt-6 flex h-10 items-center gap-2.5 rounded-xl text-[13.5px] text-faint transition-colors hover:text-text ${
          slim ? "w-10 justify-center" : "w-full px-3"
        }`}
      >
        <Search size={16} className="shrink-0" />
        {!slim && (
          <>
            <span className="flex-1 text-left">Search</span>
            <kbd className="rounded-md border border-line px-1.5 py-px font-mono text-[11px]">⌘K</kbd>
          </>
        )}
      </button>

      <LayoutGroup id="sidenav">
        <nav aria-label="Main" className={`mt-6 flex flex-col gap-1 ${slim ? "items-center" : ""}`}>
          {NAV.map(({ href, label, icon: Icon, tone, hint }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                style={toneVar(tone)}
                className={`group/nav relative flex h-10 items-center gap-3 rounded-xl text-[14px] font-medium transition-colors ${
                  slim ? "w-10 justify-center" : "px-3"
                } ${active ? "text-text" : "text-muted hover:bg-[var(--primary-soft)] hover:text-text"}`}
              >
                {active && (
                  <motion.span
                    layoutId="sidenav-pill"
                    transition={slide}
                    className="absolute inset-0 rounded-xl border border-line-strong bg-[var(--primary-soft)] shadow-[inset_0_1px_0_var(--glass-edge)]"
                  />
                )}
                <Icon
                  size={18}
                  strokeWidth={active ? 2.2 : 1.8}
                  className={`relative shrink-0 transition-colors group-hover/nav:text-[color:var(--tone)] ${active ? "text-[color:var(--tone)]" : ""}`}
                />
                {!slim && <span className="relative whitespace-nowrap">{label}</span>}
                {/* Hover card: what's behind the link */}
                <span
                  role="presentation"
                  className={`glass !bg-surface/95 pointer-events-none absolute ${active ? "hidden" : ""} left-full top-1/2 z-50 ml-4 flex -translate-x-1 -translate-y-1/2 items-center gap-3 whitespace-nowrap rounded-xl py-2.5 pl-2.5 pr-4 opacity-0 transition-[opacity,transform] duration-150 group-hover/nav:translate-x-0 group-hover/nav:opacity-100`}
                >
                  <span className="icon-chip !h-8 !w-8">
                    <Icon size={16} />
                  </span>
                  <span>
                    <span className="block text-[13.5px] font-semibold text-text">{label}</span>
                    <span className="block text-[12px] font-normal text-muted">{hint}</span>
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>
      </LayoutGroup>

      <div className={`mt-auto flex flex-col gap-3 ${slim ? "items-center" : ""}`}>
        {!linked && (
          <Link
            href="/home?link=1"
            onClick={() => window.dispatchEvent(new Event("kibitz:link"))}
            title={slim ? "Link Chess.com or Lichess" : undefined}
            className={`glass flex items-center gap-3 rounded-xl text-left transition-colors hover:!border-text ${slim ? "h-10 w-10 justify-center" : "p-3"}`}
          >
            <span className="icon-chip !h-8 !w-8" style={toneVar("green")}>
              <Link2 size={16} />
            </span>
            {!slim && (
              <span className="min-w-0">
                <span className="block text-[13.5px] font-semibold">Link your account</span>
                <span className="block text-[12px] text-muted">Chess.com or Lichess</span>
              </span>
            )}
          </Link>
        )}
        <div className={`flex gap-1 ${slim ? "flex-col" : "px-1"}`}>
          <SoundToggle />
          <ThemeToggle />
        </div>
        <div className={`flex items-center gap-3 border-t border-line pt-4 ${slim ? "flex-col" : "px-1"}`}>
          <AvatarButton size={34} onClick={onAvatar} />
          {!slim && (
            <Link href="/profile" className="min-w-0 flex-1">
              <span className={`block truncate text-[14px] font-medium ${onProfile ? "text-text" : ""}`}>{name}</span>
              <span className="block text-[12px] text-faint hover:text-muted">View profile</span>
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}

function MobileTop({ onAvatar }: { onAvatar: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[var(--sidebar)] backdrop-blur-2xl md:hidden">
      <div className="flex h-14 items-center gap-1.5 px-4">
        <Link href="/" className="mr-auto rounded-lg" aria-label="Kibitz home page">
          <Wordmark />
        </Link>
        <button
          type="button"
          onClick={openQuickSearch}
          aria-label="Search Kibitz"
          className="pressable grid h-9 w-9 place-items-center rounded-full text-muted hover:text-text"
        >
          <Search size={18} />
        </button>
        <SoundToggle />
        <ThemeToggle />
        <span className="ml-1">
          <AvatarButton size={30} onClick={onAvatar} />
        </span>
      </div>
    </header>
  );
}

function MobileTabs({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-[var(--sidebar)] px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1 backdrop-blur-2xl md:hidden"
    >
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 text-[11px] font-medium ${active ? "text-text" : "text-faint"}`}
          >
            <Icon size={20} strokeWidth={active ? 2.25 : 1.75} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
