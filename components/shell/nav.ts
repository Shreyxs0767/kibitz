import { BookOpen, House, MagnifyingGlass, PuzzlePiece } from "@phosphor-icons/react";
import type { ComponentType } from "react";
import { PawnIcon } from "./PawnIcon";

export interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; weight?: "fill" | "duotone"; className?: string }>;
}

export const NAV: NavItem[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/review", label: "Review", icon: MagnifyingGlass },
  { href: "/play", label: "Play", icon: PawnIcon },
  { href: "/puzzles", label: "Puzzles", icon: PuzzlePiece },
  { href: "/learn", label: "Learn", icon: BookOpen },
];

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Pages built around a big board get the slim icon rail, to give the board room. */
export const isBoardPage = (pathname: string) =>
  isActive(pathname, "/review") || isActive(pathname, "/play") || pathname.startsWith("/puzzles/") || pathname === "/learn/openings";
