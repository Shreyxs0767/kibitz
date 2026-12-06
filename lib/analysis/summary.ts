import type { Review } from "./review";
import { LABEL_NAMES } from "./types";

const moveName = (ply: number, san: string) => `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? "." : "…"}${san}`;

/** A short, friendly overview of the game for the coach card. */
export function summarize(review: Review, result: string | undefined): string {
  const { w, b } = review.players;
  const parts: string[] = [];

  if (result === "1-0") parts.push(`${w.name} won.`);
  else if (result === "0-1") parts.push(`${b.name} won.`);
  else if (result === "1/2-1/2") parts.push("The game was drawn.");

  if (w.accuracy !== null && b.accuracy !== null) {
    const [hi, lo] = w.accuracy >= b.accuracy ? [w, b] : [b, w];
    if (Math.abs(w.accuracy - b.accuracy) < 3) parts.push("Both sides played at a similar level.");
    else parts.push(`${hi.name} played more accurately, ${hi.accuracy!.toFixed(1)} to ${lo.accuracy!.toFixed(1)}.`);
  }

  const worst = review.moves
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => m.label === "blunder" || m.label === "mistake" || m.label === "miss")
    .sort((a, z) => z.m.loss - a.m.loss)[0];
  if (worst)
    parts.push(
      `The turning point was ${moveName(worst.m.ply, worst.m.san)}, a ${LABEL_NAMES[worst.m.label].toLowerCase()}.`,
    );

  const brilliant = review.moves.filter((m) => m.label === "brilliant");
  if (brilliant.length === 1) parts.push(`Look out for the brilliant ${moveName(brilliant[0].ply, brilliant[0].san)}.`);
  else if (brilliant.length > 1) parts.push(`There are ${brilliant.length} brilliant moves to find.`);

  return parts.join(" ") || "Step through the game to see how every move rates.";
}
