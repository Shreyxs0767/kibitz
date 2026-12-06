"use client";

import { SignIn } from "@phosphor-icons/react";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BOARD_PAGES, isActive, NAV } from "./nav";

const pill = { type: "spring", duration: 0.35, bounce: 0.15 } as const;

/**
 * The app frame: a sidebar on laptops (a slim icon rail on board pages)
 * and a top bar plus bottom tabs on phones.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const rail = BOARD_PAGES.some((p) => isActive(pathname, p));

  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar pathname={pathname} rail={rail} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <main className="flex w-full flex-1 flex-col px-4 pb-24 pt-4 md:px-7 md:pb-8 md:pt-6">{children}</main>
      </div>
      <MobileTabs pathname={pathname} />
    </div>
  );
}

function Sidebar({ pathname, rail }: { pathname: string; rail: boolean }) {
  // Wide sidebar with labels on big screens, except on board pages
  const wide = rail ? "" : "xl:w-[236px] xl:px-4";
  const label = rail ? "sr-only" : "sr-only xl:not-sr-only";
  return (
    <aside
      className={`sticky top-0 z-30 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-line bg-sidebar px-3 py-5 md:flex ${wide}`}
      aria-label="Main"
    >
      <Link href="/home" className={`pressable mb-8 flex rounded-xl px-2 ${rail ? "justify-center" : "justify-center xl:justify-start"}`} aria-label="Kibitz home">
        <span className={rail ? "" : "xl:hidden"}>
          <Wordmark showName={false} />
        </span>
        {!rail && (
          <span className="hidden xl:block">
            <Wordmark />
          </span>
        )}
      </Link>

      <LayoutGroup id="sidebar">
        <nav className="flex flex-col gap-1">
          {NAV.map(({ href, label: text, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors duration-150 ${
                  rail ? "justify-center" : "justify-center xl:justify-start"
                } ${active ? "text-text" : "text-muted hover:text-text"}`}
              >
                {active && (
                  <motion.span layoutId="nav-pill" transition={pill} className="absolute inset-0 rounded-xl bg-surface-2 shadow-[inset_0_1px_0_var(--highlight)]">
                    <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-full bg-accent" />
                  </motion.span>
                )}
                <Icon size={22} weight={active ? "fill" : "regular"} className={`relative shrink-0 ${active ? "text-accent" : ""}`} />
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

      <div className="mt-auto flex flex-col gap-1 border-t border-line pt-4">
        <div className={`flex items-center gap-3 px-1.5 ${rail ? "justify-center" : "justify-center xl:justify-start"}`}>
          <ThemeToggle />
          <span className={`text-[14px] text-muted ${label}`}>Theme</span>
        </div>
        <button
          type="button"
          disabled
          className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-faint ${rail ? "justify-center" : "justify-center xl:justify-start"}`}
          aria-label="Sign in (coming soon)"
          title="Sign in is coming soon"
        >
          <SignIn size={22} className="shrink-0" />
          <span className={label}>Sign in</span>
          <span className={`ml-auto rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${rail ? "hidden" : "hidden xl:inline"}`}>
            Soon
          </span>
        </button>
      </div>
    </aside>
  );
}

function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-glass px-4 backdrop-blur-xl md:hidden">
      <Link href="/home" className="pressable rounded-lg" aria-label="Kibitz home">
        <Wordmark />
      </Link>
      <ThemeToggle />
    </header>
  );
}

function MobileTabs({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-glass px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 backdrop-blur-xl md:hidden"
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
              {active && <motion.span layoutId="tab-pill-mobile" transition={pill} className="absolute inset-x-2 inset-y-0.5 rounded-xl bg-surface-2" />}
              <Icon size={22} weight={active ? "fill" : "regular"} className="relative" />
              <span className="relative">{label}</span>
            </Link>
          );
        })}
      </LayoutGroup>
    </nav>
  );
}
