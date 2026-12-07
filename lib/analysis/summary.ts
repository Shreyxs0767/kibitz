import type { Review } from "./review";
import { LABEL_NAMES } from "./types";

const moveName = (ply: number, san: string) => `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? "." : "…"}${san}`;

const BAD = ["mistake", "miss", "blunder"];

/** Index (into review.moves) of the costliest mistake, miss or blunder, or null in a clean game. */
export function biggestMistake(review: Review): number | null {
  let worst: number | null = null;
  review.moves.forEach((m, i) => {
    if (BAD.includes(m.label) && (worst === null || m.loss > review.moves[worst].loss)) worst = i;
  });
  return worst;
}

/** Kibby's introduction to the game for the coach card: what happened, and where to start. */
export function summarize(review: Review, result: string | undefined): string {
  const { w, b } = review.players;
  const bad = review.moves.filter((m) => BAD.includes(m.label)).length;
  const parts: string[] = [
    bad === 0
      ? "Hey! I'm Kibby. I've looked through your game, and there isn't a single mistake or blunder in it."
      : `Hey! I'm Kibby. I've looked through your game and found ${bad === 1 ? "one moment" : `${bad} moments`} I'd really like to revisit with you.`,
  ];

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

  parts.push(
    bad === 0
      ? "Step through it to see your best moves."
      : "Don't worry, we're here to learn, not judge. Let's start with the biggest mistake.",
  );
  return parts.join(" ");
}
