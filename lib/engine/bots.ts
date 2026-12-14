import type { Color, EngineLine } from "@/lib/analysis/types";
import { winPercentFor } from "@/lib/analysis/winPercent";

export interface Bot {
  id: string;
  name: string;
  rating: number;
  blurb: string;
  /** Avatar tile gradient colours. */
  colors: [string, string];
  /** Search depth, number of candidate moves, how loosely it picks (win % units), chance of a random move. */
  depth: number;
  lines: number;
  temperature: number;
  randomRate: number;
}

/** Face image for a bot (drawn with DiceBear Avataaars / Bottts, see CREDITS.md). */
export const botAvatar = (id: string) => `/bots/${id}.svg`;

// Engine settings at known ratings; bots in between are interpolated
const CURVE = [
  { rating: 250, depth: 1, lines: 8, temperature: 40, randomRate: 0.55 },
  { rating: 400, depth: 1, lines: 6, temperature: 30, randomRate: 0.4 },
  { rating: 700, depth: 2, lines: 6, temperature: 18, randomRate: 0.22 },
  { rating: 1000, depth: 4, lines: 5, temperature: 11, randomRate: 0.12 },
  { rating: 1300, depth: 8, lines: 4, temperature: 7, randomRate: 0.06 },
  { rating: 1600, depth: 10, lines: 4, temperature: 4, randomRate: 0.03 },
  { rating: 1900, depth: 13, lines: 3, temperature: 2.2, randomRate: 0.01 },
  { rating: 2200, depth: 16, lines: 2, temperature: 1, randomRate: 0 },
  { rating: 2600, depth: 18, lines: 2, temperature: 0.4, randomRate: 0 },
  { rating: 3000, depth: 20, lines: 1, temperature: 0.01, randomRate: 0 },
];

/** Engine settings that play at roughly this rating. */
export function strengthFor(rating: number) {
  const i = Math.min(CURVE.length - 1, Math.max(1, CURVE.findIndex((c) => c.rating >= rating)));
  const a = CURVE[i - 1];
  const b = CURVE[i];
  const t = Math.min(1, Math.max(0, (rating - a.rating) / (b.rating - a.rating)));
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    depth: Math.round(mix(a.depth, b.depth)),
    lines: Math.round(mix(a.lines, b.lines)),
    temperature: +mix(a.temperature, b.temperature).toFixed(2),
    randomRate: +mix(a.randomRate, b.randomRate).toFixed(3),
  };
}

const bot = (id: string, name: string, rating: number, blurb: string, colors: [string, string]): Bot => ({
  id,
  name,
  rating,
  blurb,
  colors,
  ...strengthFor(rating),
});

export const BOTS: Bot[] = [
  bot("pip", "Pip", 250, "Just learned how the knight moves. Very excited about it.", ["#9fd4f2", "#3a7fb4"]),
  bot("momo", "Momo", 400, "Loves moving the queen out early. Every single game.", ["#ffc1cc", "#c45a7a"]),
  bot("bramble", "Bramble", 550, "Grabs every pawn it sees. Sometimes that's a trap.", ["#b8efc9", "#3f8f5c"]),
  bot("ruby", "Ruby", 700, "Plays fast and laughs at her own blunders.", ["#ffb3a7", "#c2463a"]),
  bot("juniper", "Juniper", 850, "Knows the opening rules and mostly follows them.", ["#c9f0d8", "#4c9a6d"]),
  bot("theo", "Theo", 1000, "Quiet, solid, and very hard to trick in the opening.", ["#9fc2e0", "#2f5f86"]),
  bot("priya", "Priya", 1150, "Spots forks from a mile away. Watch your knights.", ["#ffb0d2", "#b2407a"]),
  bot("fenwick", "Captain Fenwick", 1300, "Attacks your king at the first chance. Loud about it.", ["#f0a07a", "#b2512c"]),
  bot("ines", "Inès", 1450, "Gambit lover. Will give you a pawn and take your king.", ["#fff0a8", "#c49a2c"]),
  bot("marlowe", "Marlowe", 1600, "Patient club player. Punishes loose pieces.", ["#c9a7f0", "#7651b0"]),
  bot("kenji", "Kenji", 1750, "Blitz addict. Sharp tactics, sharper openings.", ["#8f9ba6", "#2a333b"]),
  bot("sable", "Sable", 1900, "Plays the long game and loves an endgame.", ["#d6d9de", "#5d6873"]),
  bot("okafor", "Dr. Okafor", 2050, "Prepares like a scientist. Knows your opening better than you.", ["#8fc7f0", "#2f6aa8"]),
  bot("ironwood", "Ironwood", 2200, "Master strength. Rarely gives anything away.", ["#d7b56d", "#6f5320"]),
  bot("valentina", "Valentina", 2400, "International Master. Squeezes wins out of equal positions.", ["#ff9f9f", "#9c2f3a"]),
  bot("oleg", "Grandmaster Oleg", 2650, "Old-school grandmaster. Calm, deep, merciless.", ["#b9bec4", "#3b4248"]),
  bot("kibby", "Kibby Max", 3000, "Stockfish at full strength. Good luck.", ["#f2cf7c", "#3f9459"]),
];

export const LEVELS = [
  { name: "Beginner", max: 700 },
  { name: "Intermediate", max: 1300 },
  { name: "Advanced", max: 1900 },
  { name: "Master", max: 9999 },
] as const;

/**
 * Picks the bot's move from the engine's candidate lines. Moves close to the
 * best are likely; weaker bots also wander off with a random legal move.
 * `random` is injectable for tests.
 */
export function chooseMove(
  lines: EngineLine[],
  side: Color,
  legal: string[],
  bot: Pick<Bot, "temperature" | "randomRate">,
  random: () => number = Math.random,
): string {
  const candidates = lines.filter((l) => l.pv[0]);
  if (!candidates.length || (legal.length && random() < bot.randomRate))
    return legal[Math.floor(random() * legal.length)];
  const wins = candidates.map((l) => winPercentFor(l.score, side));
  const best = Math.max(...wins);
  const weights = wins.map((w) => Math.exp(-(best - w) / Math.max(bot.temperature, 0.001)));
  let pick = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < candidates.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return candidates[i].pv[0];
  }
  return candidates[0].pv[0];
}
