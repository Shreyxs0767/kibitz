/** Rating pools we convert between. */
export const POOLS = [
  { id: "ccRapid", name: "Chess.com Rapid" },
  { id: "ccBlitz", name: "Chess.com Blitz" },
  { id: "liRapid", name: "Lichess Rapid" },
  { id: "liBlitz", name: "Lichess Blitz" },
  { id: "fide", name: "FIDE (classical)" },
] as const;

export type Pool = (typeof POOLS)[number]["id"];

/**
 * Roughly equal strength across pools, one row per level. A rough guide drawn
 * from public community surveys; individual players vary a lot.
 */
const ROWS: Record<Pool, number>[] = [
  { ccRapid: 400, ccBlitz: 300, liRapid: 1000, liBlitz: 900, fide: 1000 },
  { ccRapid: 800, ccBlitz: 650, liRapid: 1350, liBlitz: 1250, fide: 1200 },
  { ccRapid: 1000, ccBlitz: 850, liRapid: 1500, liBlitz: 1400, fide: 1350 },
  { ccRapid: 1200, ccBlitz: 1050, liRapid: 1650, liBlitz: 1550, fide: 1500 },
  { ccRapid: 1400, ccBlitz: 1250, liRapid: 1800, liBlitz: 1700, fide: 1600 },
  { ccRapid: 1600, ccBlitz: 1450, liRapid: 1950, liBlitz: 1850, fide: 1700 },
  { ccRapid: 1800, ccBlitz: 1650, liRapid: 2100, liBlitz: 2000, fide: 1850 },
  { ccRapid: 2000, ccBlitz: 1900, liRapid: 2250, liBlitz: 2200, fide: 2000 },
  { ccRapid: 2200, ccBlitz: 2150, liRapid: 2400, liBlitz: 2400, fide: 2150 },
  { ccRapid: 2400, ccBlitz: 2400, liRapid: 2550, liBlitz: 2550, fide: 2300 },
  { ccRapid: 2600, ccBlitz: 2650, liRapid: 2700, liBlitz: 2750, fide: 2450 },
];

/** Converts by straight-line interpolation between the rows; clamps at the ends. */
export function convertRating(value: number, from: Pool, to: Pool): number {
  const xs = ROWS.map((r) => r[from]);
  const ys = ROWS.map((r) => r[to]);
  if (value <= xs[0]) return ys[0] + (value - xs[0]);
  if (value >= xs[xs.length - 1]) return ys[ys.length - 1] + (value - xs[xs.length - 1]);
  const i = xs.findIndex((x) => x >= value);
  const t = (value - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return Math.round((ys[i - 1] + t * (ys[i] - ys[i - 1])) / 5) * 5;
}
