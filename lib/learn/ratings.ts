/** Rating pools we convert between, with how far real players spread around each estimate. */
export const POOLS = [
  { id: "ccRapid", name: "Chess.com Rapid", spread: 115 },
  { id: "ccBlitz", name: "Chess.com Blitz", spread: 0 },
  { id: "ccBullet", name: "Chess.com Bullet", spread: 135 },
  { id: "liRapid", name: "Lichess Rapid", spread: 90 },
  { id: "liBlitz", name: "Lichess Blitz", spread: 70 },
  { id: "liClassical", name: "Lichess Classical", spread: 90 },
  { id: "fide", name: "FIDE (classical)", spread: 75 },
  { id: "uscf", name: "USCF", spread: 120 },
] as const;

export type Pool = (typeof POOLS)[number]["id"];

export const SOURCE = {
  name: "ChessGoals rating comparison survey",
  url: "https://chessgoals.com/rating-comparison/",
  note: "Almost 20,000 active players who are rated on more than one site, updated July 2026.",
};

// ChessGoals table, keyed by Chess.com Blitz. null = no FIDE value at that level (the FIDE floor is 1400).
// Columns: ccBlitz, ccBullet, ccRapid, uscf, fide, liBlitz, liRapid, liClassical
const DATA: (number | null)[][] = [
  [500, 550, 815, 925, null, 1090, 1290, 1505],
  [600, 615, 905, 1000, null, 1160, 1360, 1540],
  [700, 685, 995, 1075, null, 1225, 1425, 1575],
  [800, 760, 1085, 1150, null, 1290, 1490, 1610],
  [900, 840, 1170, 1220, null, 1360, 1555, 1650],
  [1000, 920, 1255, 1285, null, 1425, 1615, 1690],
  [1100, 1010, 1340, 1350, 1660, 1490, 1680, 1730],
  [1200, 1100, 1420, 1415, 1670, 1555, 1740, 1770],
  [1300, 1195, 1500, 1475, 1685, 1620, 1795, 1815],
  [1400, 1290, 1580, 1540, 1710, 1685, 1850, 1860],
  [1500, 1385, 1655, 1600, 1740, 1755, 1905, 1900],
  [1600, 1485, 1730, 1655, 1780, 1820, 1960, 1945],
  [1700, 1590, 1800, 1715, 1820, 1885, 2015, 1990],
  [1800, 1690, 1870, 1775, 1865, 1950, 2065, 2035],
  [1900, 1795, 1935, 1835, 1915, 2015, 2115, 2080],
  [2000, 1900, 1995, 1890, 1965, 2080, 2165, 2120],
  [2100, 2005, 2055, 1950, 2020, 2145, 2215, 2165],
  [2200, 2110, 2110, 2010, 2075, 2210, 2260, 2205],
  [2300, 2215, 2165, 2070, 2135, 2275, 2310, 2245],
  [2400, 2320, 2215, 2130, 2190, 2340, 2355, 2280],
  [2500, 2425, 2260, 2195, 2245, 2410, 2400, 2320],
  [2600, 2530, 2300, 2255, 2300, 2475, 2445, 2350],
  [2700, 2630, 2340, 2325, 2350, 2540, 2490, 2385],
  [2800, 2725, 2375, 2390, 2400, 2610, 2530, 2415],
  [2900, 2825, 2405, 2460, 2445, 2675, 2575, 2440],
  [3000, 2915, 2430, 2535, 2485, 2745, 2615, 2465],
];
const COLUMN: Record<Pool, number> = { ccBlitz: 0, ccBullet: 1, ccRapid: 2, uscf: 3, fide: 4, liBlitz: 5, liRapid: 6, liClassical: 7 };

/**
 * Converts by straight-line interpolation between survey rows. Returns null
 * outside the range the survey covers, rather than guessing.
 */
export function convertRating(value: number, from: Pool, to: Pool): number | null {
  const rows = DATA.filter((r) => r[COLUMN[from]] != null && r[COLUMN[to]] != null);
  const xs = rows.map((r) => r[COLUMN[from]]!);
  const ys = rows.map((r) => r[COLUMN[to]]!);
  if (value < xs[0] || value > xs[xs.length - 1]) return null;
  const i = Math.max(1, xs.findIndex((x) => x >= value));
  const t = (value - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return Math.round((ys[i - 1] + t * (ys[i] - ys[i - 1])) / 5) * 5;
}

/** The lowest and highest rating the survey covers for a pool. */
export function poolRange(pool: Pool): [number, number] {
  const vals = DATA.map((r) => r[COLUMN[pool]]).filter((v): v is number => v != null);
  return [vals[0], vals[vals.length - 1]];
}
