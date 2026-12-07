import { BookOpen, House, Search as MagnifyingGlass, Puzzle as PuzzlePiece } from "lucide-react";
import type { ComponentType } from "react";
import type { Tone } from "@/components/ui/FeatureIcon";
import { PawnIcon } from "./PawnIcon";

export interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  /** Colour of the icon tile, and a few plain words under the name. */
  tone: Tone;
  hint: string;
}

export const NAV: NavItem[] = [
  { href: "/home", label: "Home", icon: House, tone: "gold", hint: "Your games at a glance" },
  { href: "/review", label: "Review", icon: MagnifyingGlass, tone: "blue", hint: "See where a game turned" },
  { href: "/play", label: "Play", icon: PawnIcon, tone: "green", hint: "A bot or a friend" },
  { href: "/puzzles", label: "Puzzles", icon: PuzzlePiece, tone: "orange", hint: "Train your eye" },
  { href: "/learn", label: "Learn", icon: BookOpen, tone: "teal", hint: "Openings, classics, words" },
];

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Pages built around a big board get the slim icon rail, to give the board room. */
export const isBoardPage = (pathname: string) =>
  isActive(pathname, "/review") || isActive(pathname, "/play") || pathname.startsWith("/puzzles/") || pathname === "/learn/openings";
