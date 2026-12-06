import { getOk, ImportError } from "./types";
import { isChessComUsername } from "./chesscom";

/** A player's public profile and current ratings on one site. */
export interface PlayerCard {
  site: "chesscom" | "lichess";
  username: string;
  avatar?: string;
  ratings: { label: string; rating: number }[];
}

type Fetch = typeof fetch;

export async function fetchChessComPlayer(username: string, { signal, fetchFn = fetch }: { signal?: AbortSignal; fetchFn?: Fetch } = {}): Promise<PlayerCard> {
  const name = username.trim();
  if (!isChessComUsername(name)) throw new ImportError("Chess.com usernames are 3 to 25 letters, numbers, - or _.");
  const base = `https://api.chess.com/pub/player/${name.toLowerCase()}`;
  const notFound = `No Chess.com player called "${name}". Check the spelling.`;
  const [profile, stats] = await Promise.all([
    getOk(base, "Chess.com", notFound, { signal }, fetchFn).then((r) => r.json()),
    getOk(`${base}/stats`, "Chess.com", notFound, { signal }, fetchFn).then((r) => r.json()),
  ]);
  const ratings = (
    [
      ["Rapid", "chess_rapid"],
      ["Blitz", "chess_blitz"],
      ["Bullet", "chess_bullet"],
      ["Daily", "chess_daily"],
    ] as const
  ).flatMap(([label, key]) => {
    const rating = stats?.[key]?.last?.rating;
    return typeof rating === "number" ? [{ label, rating }] : [];
  });
  return { site: "chesscom", username: profile?.username ?? name, avatar: profile?.avatar, ratings };
}

export async function fetchLichessPlayer(username: string, { signal, fetchFn = fetch }: { signal?: AbortSignal; fetchFn?: Fetch } = {}): Promise<PlayerCard> {
  const name = username.trim();
  if (!/^[\w-]{2,30}$/.test(name)) throw new ImportError("Lichess usernames are 2 to 30 letters, numbers, - or _.");
  const res = await getOk(
    `https://lichess.org/api/user/${encodeURIComponent(name)}`,
    "Lichess",
    `No Lichess player called "${name}". Check the spelling.`,
    { signal },
    fetchFn,
  );
  const user = await res.json();
  const ratings = (["rapid", "blitz", "bullet", "classical"] as const)
    .filter((k) => (user?.perfs?.[k]?.games ?? 0) > 0)
    .map((k) => ({ label: k[0].toUpperCase() + k.slice(1), rating: user.perfs[k].rating as number }));
  return { site: "lichess", username: user?.username ?? name, ratings };
}
