import type { Color, EngineLine } from "@/lib/analysis/types";
import { winPercentFor } from "@/lib/analysis/winPercent";

export interface Bot {
  id: string;
  name: string;
  rating: number;
  blurb: string;
  /** Avatar gradient colours. */
  colors: [string, string];
  /** Search depth, number of candidate moves, how loosely it picks (win % units), chance of a random move. */
  depth: number;
  lines: number;
  temperature: number;
  randomRate: number;
}

export const BOTS: Bot[] = [
  { id: "pip", name: "Pip", rating: 400, blurb: "Just learned how the knight moves. Very excited about it.", colors: ["#9ad18b", "#3f8f5c"], depth: 1, lines: 6, temperature: 30, randomRate: 0.4 },
  { id: "bramble", name: "Bramble", rating: 700, blurb: "Grabs every pawn it sees. Sometimes that's a trap.", colors: ["#e5c07b", "#a8742c"], depth: 2, lines: 6, temperature: 18, randomRate: 0.22 },
  { id: "juniper", name: "Juniper", rating: 1000, blurb: "Knows the opening rules and mostly follows them.", colors: ["#8fc7e8", "#3c79a8"], depth: 4, lines: 5, temperature: 11, randomRate: 0.12 },
  { id: "fenwick", name: "Captain Fenwick", rating: 1300, blurb: "Attacks your king at the first chance. Loud about it.", colors: ["#f0a07a", "#b2512c"], depth: 6, lines: 4, temperature: 7, randomRate: 0.06 },
  { id: "marlowe", name: "Marlowe", rating: 1600, blurb: "Patient club player. Punishes loose pieces.", colors: ["#c9a7f0", "#7651b0"], depth: 8, lines: 4, temperature: 4, randomRate: 0.03 },
  { id: "sable", name: "Sable", rating: 1900, blurb: "Plays the long game and loves an endgame.", colors: ["#9aa6b2", "#46525e"], depth: 11, lines: 3, temperature: 2.2, randomRate: 0.01 },
  { id: "ironwood", name: "Ironwood", rating: 2200, blurb: "Master strength. Rarely gives anything away.", colors: ["#d7b56d", "#6f5320"], depth: 14, lines: 2, temperature: 1, randomRate: 0 },
  { id: "kibby", name: "Kibby Max", rating: 2900, blurb: "Stockfish at full depth. Good luck.", colors: ["#f2cf7c", "#3f9459"], depth: 18, lines: 1, temperature: 0.01, randomRate: 0 },
];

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
