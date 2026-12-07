import { DEFAULT_POSITION } from "chess.js";
import type { Color } from "./analysis/types";
import type { GameRecord } from "./game/parse";

const HEADERS = ["Event", "Site", "Date", "White", "Black", "Result", "WhiteElo", "BlackElo", "TimeControl"];

/** A clean PGN for a game: the main headers and the moves (clock comments dropped to keep links short). */
export function gameToPgn(game: GameRecord): string {
  const head = HEADERS.filter((k) => game.headers[k]).map((k) => `[${k} "${game.headers[k].replace(/"/g, "'")}"]`);
  if (game.startFen !== DEFAULT_POSITION) head.push('[SetUp "1"]', `[FEN "${game.startFen}"]`);
  const [, turn, , , , full] = game.startFen.split(" ");
  let n = Number(full) || 1;
  let white = turn !== "b";
  const parts: string[] = [];
  game.moves.forEach((m, i) => {
    if (white) parts.push(`${n}.`);
    else if (i === 0) parts.push(`${n}...`);
    parts.push(m.san);
    if (!white) n++;
    white = !white;
  });
  return `${head.join("\n")}\n\n${parts.join(" ")} ${game.headers.Result ?? "*"}`.trim();
}

async function pipe(bytes: BufferSource, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
function toBase64Url(bytes: Uint8Array) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(text: string) {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/**
 * A link that reopens this review. The game travels compressed after the "#",
 * so it never reaches a server: whoever opens the link re-runs the analysis on their device.
 */
export async function shareLink(game: GameRecord, side: Color, ply = 0, origin = location.origin): Promise<string> {
  const code = toBase64Url(await pipe(new TextEncoder().encode(gameToPgn(game)), new CompressionStream("deflate-raw")));
  const params = new URLSearchParams({ g: code, side });
  if (ply > 0) params.set("ply", String(ply));
  return `${origin}/review#${params}`;
}

/** Reads a share link's "#g=…" part. Returns null if there's no game or it can't be decoded. */
export async function readShareHash(hash: string): Promise<{ pgn: string; side: Color; ply: number } | null> {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const code = params.get("g");
  if (!code) return null;
  try {
    const pgn = new TextDecoder().decode(await pipe(fromBase64Url(code), new DecompressionStream("deflate-raw")));
    const ply = Math.max(0, Number(params.get("ply")) || 0);
    return { pgn, side: params.get("side") === "b" ? "b" : "w", ply };
  } catch {
    return null;
  }
}
