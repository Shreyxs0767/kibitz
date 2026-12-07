"use client";

import { Pencil, Search } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Wordmark } from "@/components/Logo";
import { SoundToggle } from "@/components/SoundToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AvatarArt, AvatarPicker, AVATARS } from "@/components/profile/AvatarPicker";
import { startCloudSync } from "@/lib/cloud";
import { useProfile } from "@/lib/profile";
import { play, warmSounds } from "@/lib/sound";
import { isActive, isBoardPage, NAV } from "./nav";
import { openQuickSearch, QuickSearch } from "./QuickSearch";

const slide = { type: "spring", duration: 0.35, bounce: 0.1 } as const;

/**
 * The app frame: a slim top bar with plain text tabs on laptops,
 * and a top bar plus bottom tabs on phones. Pages sit in one centred column.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const wide = isBoardPage(pathname);
  useEffect(() => {
    startCloudSync();
    warmSounds();
  }, []);

  return (
    <div className="flex min-h-dvh w-full flex-col">
      <TopBar pathname={pathname} />
      <main
        className={`mx-auto flex w-full flex-1 flex-col px-4 pb-28 pt-5 md:px-8 md:pb-16 md:pt-8 ${wide ? "max-w-[1440px]" : "max-w-[1200px]"}`}
      >
        {children}
      </main>
      <MobileTabs pathname={pathname} />
      <QuickSearch />
    </div>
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

/** Your avatar; clicking it opens the avatar picker. A pencil shows on hover. */
function AvatarButton({ size, onClick, className = "" }: { size: number; onClick: () => void; className?: string }) {
  const profile = useProfile();
  const name = profile.displayName || profile.chesscom || profile.lichess || "Guest";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`pressable group/avatar relative rounded-full ring-1 ring-line-strong focus-visible:ring-2 focus-visible:ring-accent ${className}`}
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

function TopBar({ pathname }: { pathname: string }) {
  const [picking, setPicking] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);
  const openPicker = () => {
    play("click");
    setPicking(true);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-6 px-4 md:px-8">
        <Link href="/" className="shrink-0 rounded-lg" aria-label="Kibitz home page">
          <Wordmark />
        </Link>

        <LayoutGroup id="topnav">
          <nav aria-label="Main" className="hidden h-full items-stretch gap-1 md:flex">
            {NAV.map(({ href, label }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => !active && play("click")}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center px-3 text-[14px] transition-colors duration-150 ${
                    active ? "text-text" : "text-muted hover:text-text"
                  }`}
                >
                  {label}
                  {active && (
                    <motion.span layoutId="topnav-line" transition={slide} className="absolute inset-x-3 -bottom-px h-px bg-text" />
                  )}
                </Link>
              );
            })}
          </nav>
        </LayoutGroup>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={openQuickSearch}
            aria-label="Search Kibitz (Command K)"
            className="hidden h-9 w-56 items-center gap-2 rounded-lg border border-line px-3 text-[13.5px] text-faint transition-colors hover:border-line-strong hover:text-muted lg:flex"
          >
            <Search size={15} className="shrink-0" />
            <span className="flex-1 text-left">Search</span>
            <kbd className="rounded border border-line px-1.5 py-px font-mono text-[11px]">⌘K</kbd>
          </button>
          <button
            type="button"
            onClick={openQuickSearch}
            aria-label="Search Kibitz"
            className="pressable grid h-9 w-9 place-items-center rounded-full text-muted hover:text-text lg:hidden"
          >
            <Search size={18} />
          </button>
          <SoundToggle />
          <ThemeToggle />
          <Link
            href="/profile"
            onClick={() => play("click")}
            className={`hidden h-9 items-center rounded-lg px-3 text-[14px] transition-colors sm:flex ${
              isActive(pathname, "/profile") ? "text-text" : "text-muted hover:text-text"
            }`}
          >
            Profile
          </Link>
          <AvatarButton size={30} onClick={openPicker} className="ml-1" />
        </div>
      </div>
      <AvatarPicker open={picking} onClose={closePicker} />
    </header>
  );
}

function MobileTabs({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-[color-mix(in_srgb,var(--bg)_92%,transparent)] px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1 backdrop-blur-md md:hidden"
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
