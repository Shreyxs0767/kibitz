// Builds data/openings.json from the Lichess chess-openings dataset (CC0):
// https://github.com/lichess-org/chess-openings
// Every position along every named opening line counts as "book".
// Run with: npm run openings
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Chess } from "chess.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = "https://raw.githubusercontent.com/lichess-org/chess-openings/master/";

/** Position key: piece placement, side to move, castling, en passant. */
const key = (fen) => fen.split(" ").slice(0, 4).join(" ");

const named = {}; // position -> { eco, name } (only positions that end a named line)
const book = new Set();

for (const file of ["a", "b", "c", "d", "e"]) {
  const text = await (await fetch(`${base}${file}.tsv`)).text();
  for (const line of text.trim().split("\n").slice(1)) {
    const [eco, name, pgn] = line.split("\t");
    const chess = new Chess();
    for (const tok of pgn.split(/\s+/)) {
      if (/^\d+\.$/.test(tok) || !tok) continue;
      chess.move(tok);
      book.add(key(chess.fen()));
    }
    named[key(chess.fen())] = [eco, name];
  }
}

writeFileSync(
  join(root, "data", "openings.json"),
  JSON.stringify({ named, book: [...book] }),
);
console.log(`Wrote ${Object.keys(named).length} named openings, ${book.size} book positions`);
