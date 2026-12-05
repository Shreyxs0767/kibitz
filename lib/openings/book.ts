/** Position key used by the openings data: placement, side to move, castling, en passant. */
export function positionKey(fen: string): string {
  return fen.split(" ").slice(0, 4).join(" ");
}

export interface OpeningsData {
  /** position -> [ECO code, opening name] */
  named: Record<string, [string, string]>;
  book: string[];
}

export interface OpeningBook {
  isBook(fen: string): boolean;
  /** Name of the opening reached in this exact position, if any. */
  nameAt(fen: string): { eco: string; name: string } | null;
}

export function createOpeningBook(data: OpeningsData): OpeningBook {
  const book = new Set(data.book);
  return {
    isBook: (fen) => book.has(positionKey(fen)),
    nameAt: (fen) => {
      const hit = data.named[positionKey(fen)];
      return hit ? { eco: hit[0], name: hit[1] } : null;
    },
  };
}

let cached: Promise<OpeningBook> | null = null;
/** Loads the openings data lazily (it's ~1 MB, so it isn't in the main bundle). */
export function loadOpeningBook(): Promise<OpeningBook> {
  cached ??= import("@/data/openings.json").then((m) =>
    createOpeningBook(m.default as unknown as OpeningsData),
  );
  return cached;
}
